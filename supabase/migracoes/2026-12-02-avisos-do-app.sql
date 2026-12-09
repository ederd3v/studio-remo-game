-- ============================================================
-- AVISOS DO APP (notificação "lançaram um tempo seu") — 02/12/2026
-- Rodar UMA vez no SQL Editor do Supabase (pode rodar de novo sem estragar nada).
-- O mesmo conteúdo já está no supabase/schema.sql, que continua sendo o banco inteiro.
--
--   · seguir_atleta(aparelho, plataforma, atleta) → o app do celular passa a seguir um atleta
--   · parar_avisos(aparelho)                      → desliga os avisos daquele aparelho
--   · aviso_do_tempo(id)                          → SÓ para a função avisar-tempo (chave secreta):
--                                                   texto do aviso + aparelhos que seguem o atleta
--   · esquecer_aparelho(aparelho)                 → SÓ para a função: tira código que a Apple recusou
-- ============================================================

-- o código de notificação de cada celular (Apple/Google) e o atleta que ele segue
create table if not exists public.aparelhos (
  token      text primary key check (char_length(token) between 20 and 300),
  plataforma text not null check (plataforma in ('ios', 'android')),
  atleta     uuid not null references public.atletas,
  criado_em  timestamptz not null default now(),
  visto_em   timestamptz not null default now()
);
create index if not exists aparelhos_atleta on public.aparelhos (atleta);
alter table public.aparelhos enable row level security;
-- sem policy, como as outras: só as funções abaixo mexem nela

create or replace function public.seguir_atleta(p_aparelho text, p_plataforma text, p_atleta uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_aparelho is null or char_length(p_aparelho) not between 20 and 300 or p_aparelho !~ '^[A-Za-z0-9:_.-]+$' then
    raise exception 'aparelho' using errcode = 'P0001';
  end if;
  if p_plataforma is null or p_plataforma not in ('ios', 'android') then raise exception 'plataforma' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.atletas where id = p_atleta and ativo) then raise exception 'atleta' using errcode = 'P0001'; end if;
  insert into public.aparelhos (token, plataforma, atleta) values (p_aparelho, p_plataforma, p_atleta)
  on conflict (token) do update set plataforma = excluded.plataforma, atleta = excluded.atleta, visto_em = now();
  -- no máximo 10 aparelhos por atleta (os mais antigos saem): ninguém enche a tabela com códigos falsos
  delete from public.aparelhos where token in (
    select token from public.aparelhos where atleta = p_atleta order by visto_em desc offset 10);
end
$$;

create or replace function public.parar_avisos(p_aparelho text) returns void
language sql security definer set search_path = '' as $$
  delete from public.aparelhos where token = p_aparelho
$$;

-- monta o aviso de um tempo recém-lançado: "Recorde pessoal!", "Primeiro tempo" ou "Tempo novo"
create or replace function public.aviso_do_tempo(p_tempo bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  r public.tempos;
  a public.atletas;
  antes numeric;
  n_antes int;
  dist_txt text;
  t_txt text;
  titulo text;
  corpo text;
begin
  select * into r from public.tempos where id = p_tempo and status = 'validado';
  if not found then return null; end if;
  select * into a from public.atletas where id = r.atleta and ativo;
  if not found then return null; end if;
  select min(t), count(*) into antes, n_antes from public.tempos
   where atleta = r.atleta and dist = r.dist and status = 'validado' and id <> r.id and data <= r.data;
  dist_txt := case r.dist when 500 then '500m' when 1000 then '1.000m' else 'Best time' end;
  t_txt := floor(r.t / 60)::int || ':' || lpad(to_char(r.t - floor(r.t / 60) * 60, 'FM00.0'), 4, '0');
  if n_antes = 0 then
    titulo := 'Primeiro tempo no ' || dist_txt || '!';
    corpo := split_part(a.nome, ' ', 1) || ', seu tempo de ' || t_txt || ' já está no ranking.';
  elsif r.t < antes then
    titulo := 'Recorde pessoal! 🏆';
    corpo := t_txt || ' no ' || dist_txt || ' (−' || to_char(antes - r.t, 'FM990.0') || 's). Veja onde você ficou no ranking.';
  else
    titulo := 'Tempo novo lançado';
    corpo := t_txt || ' no ' || dist_txt || '. Seu recorde continua ' ||
      floor(antes / 60)::int || ':' || lpad(to_char(antes - floor(antes / 60) * 60, 'FM00.0'), 4, '0') || '.';
  end if;
  return json_build_object('atleta', a.id, 'titulo', titulo, 'corpo', corpo,
    'aparelhos', coalesce((select json_agg(json_build_object('token', x.token, 'plataforma', x.plataforma))
      from public.aparelhos x where x.atleta = a.id), '[]'::json));
end
$$;

create or replace function public.esquecer_aparelho(p_aparelho text) returns void
language sql security definer set search_path = '' as $$
  delete from public.aparelhos where token = p_aparelho
$$;

grant execute on function public.seguir_atleta(text, text, uuid) to anon, authenticated;
grant execute on function public.parar_avisos(text) to anon, authenticated;
-- estas duas só a função avisar-tempo usa (com a chave secreta / service_role)
revoke all on function public.aviso_do_tempo(bigint) from public, anon, authenticated;
revoke all on function public.esquecer_aparelho(text) from public, anon, authenticated;
grant execute on function public.aviso_do_tempo(bigint) to service_role;
grant execute on function public.esquecer_aparelho(text) to service_role;
