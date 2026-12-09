// Avisos do app (supabase/schema.sql): o celular segue um atleta e recebe o aviso de tempo novo.
import { test, expect } from "@playwright/test";
import { novoBanco, chamar, chamarComoServidor, PIN_TESTE } from "./banco-teste.js";

let db, tk, lucas;
const TOKEN = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90"; // formato do código da Apple
const seguir = (aparelho, atleta, plataforma = "ios") => chamar(db, "seguir_atleta", { p_aparelho: aparelho, p_plataforma: plataforma, p_atleta: atleta });
const lancar = async (t, dist = 500) => (await chamar(db, "lancar_tempo", { p_token: tk, p_atleta: lucas, p_dist: dist, p_t: t })).dados.id;
const aviso = (id) => chamarComoServidor(db, "aviso_do_tempo", { p_tempo: id });
const aparelhos = async () => (await db.query("select token, atleta from public.aparelhos order by visto_em")).rows;

test.beforeEach(async () => {
  db = await novoBanco();
  tk = (await chamar(db, "entrar", { p_professor: 1, p_pin: PIN_TESTE })).dados.token;
  lucas = (await chamar(db, "cadastrar_atleta", { p_token: tk, p_nome: "Lucas Boabaid", p_sexo: "M", p_nasc: "2003-05-10", p_unidade: "ITJ" })).dados.id;
});

test("seguir um atleta e trocar de atleta no mesmo aparelho (não duplica)", async () => {
  expect((await seguir(TOKEN, lucas)).ok).toBe(true);
  const ana = (await chamar(db, "cadastrar_atleta", { p_token: tk, p_nome: "Ana Souza", p_sexo: "F", p_nasc: "1990-01-01", p_unidade: "ITJ" })).dados.id;
  expect((await seguir(TOKEN, ana)).ok).toBe(true);
  expect(await aparelhos()).toEqual([{ token: TOKEN, atleta: ana }]);
});

test("recusa código de aparelho estranho, plataforma errada e atleta que não existe", async () => {
  expect((await seguir("curto", lucas)).erro).toMatch(/aparelho/);
  expect((await seguir(TOKEN + "'; drop table x;--", lucas)).erro).toMatch(/aparelho/);
  expect((await seguir(TOKEN, lucas, "windows")).erro).toMatch(/plataforma/);
  expect((await seguir(TOKEN, "00000000-0000-0000-0000-000000000000")).erro).toMatch(/atleta/);
  expect(await aparelhos()).toEqual([]);
});

test("no máximo 10 aparelhos por atleta: o mais antigo sai", async () => {
  for (let i = 0; i < 12; i++) expect((await seguir(TOKEN.slice(0, -2) + String(i).padStart(2, "0"), lucas)).ok).toBe(true);
  const lista = await aparelhos();
  expect(lista).toHaveLength(10);
  expect(lista.map((x) => x.token)).not.toContain(TOKEN.slice(0, -2) + "00");
});

test("parar_avisos apaga o aparelho", async () => {
  await seguir(TOKEN, lucas);
  expect((await chamar(db, "parar_avisos", { p_aparelho: TOKEN })).ok).toBe(true);
  expect(await aparelhos()).toEqual([]);
});

test("o site não lê a tabela de aparelhos nem monta avisos (só a função do servidor)", async () => {
  await db.exec("set role anon");
  await expect(db.query("select * from public.aparelhos")).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
  const id = await lancar(100);
  expect((await chamar(db, "aviso_do_tempo", { p_tempo: id })).erro).toMatch(/permission denied/);
  expect((await chamar(db, "esquecer_aparelho", { p_aparelho: TOKEN })).erro).toMatch(/permission denied/);
});

test("o texto do aviso: primeiro tempo, recorde pessoal e tempo novo", async () => {
  await seguir(TOKEN, lucas);
  const a1 = (await aviso(await lancar(104.2))).dados;
  expect(a1.titulo).toBe("Primeiro tempo no 500m!");
  expect(a1.corpo).toBe("Lucas, seu tempo de 1:44.2 já está no ranking.");
  expect(a1.atleta).toBe(lucas);
  expect(a1.aparelhos).toEqual([{ token: TOKEN, plataforma: "ios" }]);

  const a2 = (await aviso(await lancar(98))).dados;
  expect(a2.titulo).toBe("Recorde pessoal! 🏆");
  expect(a2.corpo).toBe("1:38.0 no 500m (−6.2s). Veja onde você ficou no ranking.");

  const a3 = (await aviso(await lancar(101.5))).dados;
  expect(a3.titulo).toBe("Tempo novo lançado");
  expect(a3.corpo).toBe("1:41.5 no 500m. Seu recorde continua 1:38.0.");

  const a4 = (await aviso(await lancar(212.4, 1000))).dados;
  expect(a4.titulo).toBe("Primeiro tempo no 1.000m!");
  expect(a4.corpo).toContain("3:32.4");
});

test("tempo removido ou de atleta sem aparelho: nada a avisar", async () => {
  const id = await lancar(100);
  expect((await aviso(id)).dados.aparelhos).toEqual([]);
  await chamar(db, "remover_tempo", { p_token: tk, p_id: id });
  expect((await aviso(id)).dados).toBeNull();
});

test("esquecer_aparelho (código que a Apple recusou) tira da lista", async () => {
  await seguir(TOKEN, lucas);
  expect((await chamarComoServidor(db, "esquecer_aparelho", { p_aparelho: TOKEN })).ok).toBe(true);
  expect(await aparelhos()).toEqual([]);
});
