-- 03/12/2026 — o Studio Remo fica só com Itajaí (a única sede oficial).
-- Rodar no editor SQL do painel do Supabase (projeto vvwdaexmtwshlhgxemhr).
-- Pode rodar mais de uma vez: o que já estiver feito não muda.

begin;

-- professores e atletas de Navegantes e Balneário Camboriú passam para Itajaí
update public.professores set unidade = 'ITJ' where unidade <> 'ITJ';
update public.atletas     set unidade = 'ITJ' where unidade <> 'ITJ';

-- as outras unidades saem (sem nada ligado a elas, o banco deixa apagar)
delete from public.unidades where sigla <> 'ITJ';

commit;

-- conferência: deve mostrar só ITJ
select 'unidades' as o_que, sigla as unidade, count(*) from public.unidades group by sigla
union all select 'professores', unidade, count(*) from public.professores group by unidade
union all select 'atletas', unidade, count(*) from public.atletas group by unidade;
