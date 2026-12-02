// Banco de TESTE: um Postgres de verdade rodando dentro do Node (PGlite), carregado com o
// mesmo supabase/schema.sql do site. Nada aqui encosta no banco do cliente.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";

export const PIN_TESTE = "2468"; // PIN de teste: só existe neste banco de mentira
export const PIN_TESTE_2 = "1357";
const SCHEMA = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");

export async function novoBanco() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  // o que o Supabase já traz pronto: schema "extensions" e os papéis anon/authenticated
  await db.exec(`
    create schema if not exists extensions;
    do $do$ begin create role anon nologin; exception when duplicate_object then null; end $do$;
    do $do$ begin create role authenticated nologin; exception when duplicate_object then null; end $do$;
    do $do$ begin create role service_role nologin; exception when duplicate_object then null; end $do$;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  await db.exec(SCHEMA);
  await db.query(
    `insert into public.professores (nome, unidade, pin_hash, ativo) values
      ('Prof. Teste Itajaí', 'ITJ', extensions.crypt($1, extensions.gen_salt('bf')), true),
      ('Prof. Teste Navegantes', 'NAV', extensions.crypt($2, extensions.gen_salt('bf')), true),
      ('Prof. Inativo', 'BC', extensions.crypt('0000', extensions.gen_salt('bf')), false)`,
    [PIN_TESTE, PIN_TESTE_2],
  );
  return db;
}

// chama uma função do banco do jeito que o site chama (papel anon): { ok, dados } ou { ok:false, erro }
export async function chamar(db, fn, args = {}) {
  const nomes = Object.keys(args);
  const sql = `select public.${fn}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`;
  try {
    await db.exec("set role anon");
    const res = await db.query(sql, nomes.map((n) => args[n]));
    return { ok: true, dados: res.rows[0].r };
  } catch (e) {
    return { ok: false, erro: e.message };
  } finally {
    await db.exec("reset role");
  }
}

// chama como a função avisar-tempo chama (papel service_role, a chave secreta)
export async function chamarComoServidor(db, fn, args = {}) {
  const nomes = Object.keys(args);
  const sql = `select public.${fn}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`;
  try {
    await db.exec("set role service_role");
    const res = await db.query(sql, nomes.map((n) => args[n]));
    return { ok: true, dados: res.rows[0].r };
  } catch (e) {
    return { ok: false, erro: e.message };
  } finally {
    await db.exec("reset role");
  }
}
