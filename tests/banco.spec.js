// Banco de dados (supabase/schema.sql) — as 8 funções que o site chama, testadas num Postgres de teste.
import { test, expect } from "@playwright/test";
import { novoBanco, chamar, PIN_TESTE, PIN_TESTE_2 } from "./banco-teste.js";

let db;
test.beforeEach(async () => { db = await novoBanco(); });

const entrar = async (prof = 1, pin = PIN_TESTE) => (await chamar(db, "entrar", { p_professor: prof, p_pin: pin })).dados;
async function sessaoCom(prof = 1, pin = PIN_TESTE) { return (await entrar(prof, pin)).token; }
async function atleta(tk, nome = "Lucas Boabaid", sexo = "M", nasc = "2003-05-10", uni = "ITJ") {
  return chamar(db, "cadastrar_atleta", { p_token: tk, p_nome: nome, p_sexo: sexo, p_nasc: nasc, p_unidade: uni });
}
const lancar = (tk, a, dist, t) => chamar(db, "lancar_tempo", { p_token: tk, p_atleta: a, p_dist: dist, p_t: t });
const publico = async () => (await chamar(db, "dados_publicos")).dados;

test.describe("Leitura pública (ranking, perfil e telão)", () => {
  test("lista só os professores ativos, na ordem das unidades, sem PIN", async () => {
    const d = await publico();
    expect(d.professores.map((p) => p.nome)).toEqual(["Prof. Teste Itajaí", "Prof. Teste Navegantes"]);
    expect(JSON.stringify(d)).not.toMatch(/pin|hash|\$2[aby]\$/i);
    expect(d.atletas).toEqual([]);
    expect(d.tempos).toEqual([]);
  });

  test("o público vê só o primeiro nome e a inicial do sobrenome (LGPD)", async () => {
    const tk = await sessaoCom();
    await atleta(tk, "Lucas Boabaid da Silva");
    await atleta(tk, "  Ana   Paula   Souza ", "F", "1990-01-01");
    const nomes = (await publico()).atletas.map((a) => a.n).sort();
    expect(nomes).toEqual(["Ana S.", "Lucas S."]);
    expect(JSON.stringify(await publico())).not.toContain("Boabaid");
  });

  test("o site não consegue ler nem gravar as tabelas direto (só pelas funções)", async () => {
    for (const tabela of ["atletas", "professores", "sessoes", "tempos", "unidades"]) {
      await db.exec("set role anon");
      await expect(db.query(`select * from public.${tabela}`)).rejects.toThrow(/permission denied/);
      await db.exec("reset role");
    }
    const r = await chamar(db, "_professor", { p_token: "00000000-0000-0000-0000-000000000000" });
    expect(r.ok).toBe(false);
    expect(r.erro).toMatch(/permission denied/);
  });
});

test.describe("Entrar com PIN", () => {
  test("PIN certo abre a sessão e devolve nome e unidade", async () => {
    const s = await entrar();
    expect(s.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(s).toMatchObject({ id: 1, nome: "Prof. Teste Itajaí", u: "ITJ" });
  });

  test("PIN errado conta as tentativas e bloqueia na 5ª por 15 minutos", async () => {
    const restam = [];
    for (let i = 0; i < 5; i++) restam.push((await entrar(1, "9999")).restam);
    expect(restam).toEqual([4, 3, 2, 1, 0]);
    // bloqueado: nem o PIN certo entra
    const r = await chamar(db, "entrar", { p_professor: 1, p_pin: PIN_TESTE });
    expect(r.ok).toBe(false);
    expect(r.erro).toMatch(/^bloqueado:1[45]$/);
    // o bloqueio é só daquele professor
    expect((await entrar(2, PIN_TESTE_2)).token).toBeTruthy();
  });

  test("passado o bloqueio, o PIN certo entra e zera as tentativas", async () => {
    for (let i = 0; i < 5; i++) await entrar(1, "9999");
    await db.exec("update public.professores set bloqueado_ate = now() - interval '1 minute' where id = 1");
    expect((await entrar()).token).toBeTruthy();
    expect((await entrar(1, "0000")).restam).toBe(4);
  });

  test("acertar o PIN zera os erros anteriores", async () => {
    await entrar(1, "1111"); await entrar(1, "2222");
    await entrar();
    expect((await entrar(1, "3333")).restam).toBe(4);
  });

  test("professor desativado ou inexistente não entra", async () => {
    for (const id of [3, 99]) {
      const r = await chamar(db, "entrar", { p_professor: id, p_pin: "0000" });
      expect(r.ok).toBe(false);
      expect(r.erro).toBe("professor");
    }
  });

  test("PIN vazio conta como errado", async () => {
    expect((await entrar(1, null)).erro).toBe("pin");
  });
});

test.describe("Sessão do professor", () => {
  const operacoes = (tk) => [
    chamar(db, "atletas_da_sessao", { p_token: tk }),
    chamar(db, "registro", { p_token: tk }),
    atleta(tk),
    chamar(db, "lancar_tempo", { p_token: tk, p_atleta: "00000000-0000-0000-0000-000000000000", p_dist: 500, p_t: 100 }),
    chamar(db, "remover_tempo", { p_token: tk, p_id: 1 }),
  ];

  test("sem sessão válida, nada é gravado nem lido", async () => {
    for (const r of await Promise.all(operacoes("00000000-0000-0000-0000-000000000000"))) {
      expect(r.ok).toBe(false);
      expect(r.erro).toBe("sessao");
    }
  });

  test("sessão vencida (mais de 14 h) não vale", async () => {
    const tk = await sessaoCom();
    await db.exec("update public.sessoes set expira = now() - interval '1 second'");
    expect((await atleta(tk)).erro).toBe("sessao");
  });

  test("a sessão dura 14 horas", async () => {
    await sessaoCom();
    const { rows } = await db.query("select round(extract(epoch from expira - now()) / 3600) as h from public.sessoes");
    expect(Number(rows[0].h)).toBe(14);
  });

  test("Sair encerra a sessão", async () => {
    const tk = await sessaoCom();
    await chamar(db, "sair", { p_token: tk });
    expect((await atleta(tk)).erro).toBe("sessao");
  });

  test("professor desativado perde a sessão aberta na hora", async () => {
    const tk = await sessaoCom();
    await db.exec("update public.professores set ativo = false where id = 1");
    expect((await atleta(tk)).erro).toBe("sessao");
  });
});

test.describe("Cadastrar atleta", () => {
  test("cadastra e já devolve nome curto e idade", async () => {
    const tk = await sessaoCom();
    const r = await atleta(tk, "lucas   boabaid", "M", "2003-05-10", "NAV");
    expect(r.ok).toBe(true);
    expect(r.dados).toMatchObject({ nome: "lucas boabaid", s: "M", u: "NAV", n: "lucas B." });
    expect(r.dados.i).toBeGreaterThanOrEqual(22);
    const lista = (await chamar(db, "atletas_da_sessao", { p_token: tk })).dados;
    expect(lista.map((a) => a.nome)).toEqual(["lucas boabaid"]);
  });

  test("recusa nome sem sobrenome ou curto demais", async () => {
    const tk = await sessaoCom();
    for (const nome of ["Lucas", "Al", "   ", "Lu "]) expect((await atleta(tk, nome)).erro).toBe("nome");
  });

  test("recusa nascimento inválido (futuro, menos de 8 anos, antes de 1920 ou vazio)", async () => {
    const tk = await sessaoCom();
    const hoje = new Date();
    const ano = (n) => new Date(hoje.getFullYear() - n, hoje.getMonth(), hoje.getDate() + 1).toISOString().slice(0, 10);
    for (const nasc of [ano(-1), ano(7), "1919-12-31", null]) expect((await atleta(tk, "Fulano Teste", "M", nasc)).erro).toBe("nascimento");
    expect((await atleta(tk, "Fulano Oito", "M", ano(9))).ok).toBe(true);
  });

  test("a mesma pessoa (nome + nascimento) não vira dois cadastros, nem com maiúsculas ou espaços diferentes", async () => {
    const tk = await sessaoCom();
    expect((await atleta(tk, "Lucas Boabaid")).ok).toBe(true);
    expect((await atleta(tk, "LUCAS  boabaid ")).erro).toBe("duplicado");
    expect((await atleta(tk, "Lucas Boabaid", "M", "2004-05-10")).ok).toBe(true); // homônimo com outra data
  });

  test("sexo e unidade só aceitam os valores do site", async () => {
    const tk = await sessaoCom();
    expect((await atleta(tk, "Fulano Teste", "X")).ok).toBe(false);
    expect((await atleta(tk, "Fulano Teste", "M", "2000-01-01", "SP")).ok).toBe(false);
    expect((await publico()).atletas).toHaveLength(0);
  });
});

test.describe("Lançar tempo", () => {
  test("o tempo entra validado, arredondado e assinado pelo professor", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    const r = await lancar(tk, a, 500, 102.46);
    expect(r.ok).toBe(true);
    expect(r.dados).toMatchObject({ a, dist: 500, t: 102.5, prof: "Prof. Teste Itajaí" });
    const d = await publico();
    expect(d.tempos).toHaveLength(1);
    expect(d.tempos[0]).toMatchObject({ a, dist: 500, t: 102.5, prof: "Prof. Teste Itajaí" });
  });

  for (const [dist, min, max] of [[500, 60, 300], [1000, 130, 600], [1, 30, 900]]) {
    test(`limites do ${dist === 1 ? "best time" : dist + "m"}: aceita ${min}s a ${max}s`, async () => {
      const tk = await sessaoCom();
      const a = (await atleta(tk)).dados.id;
      expect((await lancar(tk, a, dist, min - 0.1)).erro).toBe("tempo");
      expect((await lancar(tk, a, dist, min)).ok).toBe(true);
      expect((await lancar(tk, a, dist, max)).ok).toBe(true);
      expect((await lancar(tk, a, dist, max + 0.1)).erro).toBe("tempo");
    });
  }

  test("recusa distância que não existe (ex.: 2.000m), tempo vazio e atleta inexistente", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    expect((await lancar(tk, a, 2000, 400)).erro).toBe("dist");
    expect((await lancar(tk, a, 500, null)).erro).toBe("tempo");
    expect((await lancar(tk, "00000000-0000-0000-0000-000000000000", 500, 100)).erro).toBe("atleta");
  });

  test("atleta desativado não recebe tempo e some do ranking com os tempos dele", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    await lancar(tk, a, 500, 100);
    await db.query("update public.atletas set ativo = false where id = $1", [a]);
    expect((await lancar(tk, a, 500, 99)).erro).toBe("atleta");
    const d = await publico();
    expect(d.atletas).toHaveLength(0);
    expect(d.tempos).toHaveLength(0);
  });
});

test.describe("Tirar tempo lançado errado e registro", () => {
  test("o tempo sai do ranking, mas fica no registro com quem tirou", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    const id = (await lancar(tk, a, 500, 100)).dados.id;
    const tk2 = await sessaoCom(2, PIN_TESTE_2);
    expect((await chamar(db, "remover_tempo", { p_token: tk2, p_id: id })).ok).toBe(true);
    expect((await publico()).tempos).toHaveLength(0);
    const log = (await chamar(db, "registro", { p_token: tk })).dados;
    expect(log.map((x) => [x.acao, x.prof])).toEqual([["removeu", "Prof. Teste Navegantes"], ["lançou", "Prof. Teste Itajaí"]]);
  });

  test("não dá para tirar o mesmo tempo duas vezes nem um tempo que não existe", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    const id = (await lancar(tk, a, 500, 100)).dados.id;
    await chamar(db, "remover_tempo", { p_token: tk, p_id: id });
    expect((await chamar(db, "remover_tempo", { p_token: tk, p_id: id })).erro).toBe("tempo");
    expect((await chamar(db, "remover_tempo", { p_token: tk, p_id: 999 })).erro).toBe("tempo");
  });

  test("o registro mostra os 40 mais recentes, do mais novo para o mais velho", async () => {
    const tk = await sessaoCom();
    const a = (await atleta(tk)).dados.id;
    for (let i = 0; i < 45; i++) await lancar(tk, a, 500, 100 + i);
    const log = (await chamar(db, "registro", { p_token: tk })).dados;
    expect(log).toHaveLength(40);
    expect(log[0].t).toBe(144);
    const datas = log.map((x) => new Date(x.quando).getTime());
    expect([...datas].sort((x, y) => y - x)).toEqual(datas);
  });
});

test.describe("Unidades", () => {
  test("as 5 unidades existem e Florianópolis (FLN) recebe atleta e tempo", async () => {
    const tk = await sessaoCom();
    const r = await atleta(tk, "Marina Floriani", "F", "1995-04-02", "FLN");
    expect(r.ok, r.erro).toBe(true);
    expect((await lancar(tk, r.dados.id, 500, 118.4)).ok).toBe(true);
    const d = await publico();
    expect(d.atletas.find((a) => a.id === r.dados.id)).toMatchObject({ n: "Marina F.", u: "FLN" });
    for (const u of ["ITJ", "NAV", "JOI", "BC", "FLN"]) expect((await atleta(tk, "Teste " + u, "M", "1990-01-01", u)).ok, u).toBe(true);
  });
});
