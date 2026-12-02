// Funções de cálculo e formatação do site (assets/app.js), testadas dentro do Chrome.
import { test, expect } from "@playwright/test";

// todos os testes deste arquivo usam a mesma página: rodam em sequência, no mesmo processo
test.describe.configure({ mode: "default" });

let pagina;
test.beforeAll(async ({ browser }) => {
  pagina = await browser.newPage();
  await pagina.addInitScript(() => { window.__SRG_TESTE__ = {}; });
  await pagina.goto("/?demo#/ranking");
  await pagina.waitForFunction(() => window.__SRG_TESTE__.fn);
});
test.afterAll(async () => pagina.close());

// roda uma função do site com os argumentos dados
const f = (nome, ...args) => pagina.evaluate(([n, a]) => window.__SRG_TESTE__.fn[n](...a), [nome, args]);

test.describe("Tempo do ergômetro", () => {
  test("formata segundos como m:ss.d", async () => {
    const casos = { 0: "0:00.0", 9.5: "0:09.5", 59.96: "1:00.0", 60: "1:00.0", 102.5: "1:42.5", 215: "3:35.0", 599.94: "9:59.9", 600: "10:00.0" };
    for (const [s, esperado] of Object.entries(casos)) expect(await f("fmt", +s)).toBe(esperado);
  });

  test("lê o tempo do jeito que o professor digita", async () => {
    const casos = {
      "1:42.5": 102.5, "1:42,5": 102.5, " 1:42.5 ": 102.5, "1:42": 102, "1:05.0": 65, "1:5": 65, "0:59.9": 59.9,
      "102.5": 102.5, "102,5": 102.5, "95": 95, "10:00.0": 600,
    };
    for (const [txt, esperado] of Object.entries(casos)) expect(await f("parseTempo", txt), txt).toBe(esperado);
  });

  test("recusa o que não é tempo", async () => {
    for (const txt of ["", "abc", "1:60", "1:42.55", "1:42:30", "-1:30", "1.42.5", "1000", ":30", "1:"]) expect(await f("parseTempo", txt), txt).toBeNull();
  });

  test("split /500m e watts (fórmula da Concept2)", async () => {
    expect(await f("split", 102.5, 500)).toBe("1:42.5");
    expect(await f("split", 215, 1000)).toBe("1:47.5");
    expect(await f("split", 95, 1)).toBeNull(); // best time não tem distância fixa
    expect(await f("watts", 100, 500)).toBe(350); // 2:00/500m = 203 W é a referência clássica: 2.8/(0.24)^3
    expect(await f("watts", 120, 500)).toBe(203);
    expect(await f("watts", 95, 1)).toBeNull();
  });

  test("nome das categorias", async () => {
    expect(await f("distLbl", 500)).toBe("500m");
    expect(await f("distLbl", 1000)).toBe("1.000m");
    expect(await f("distLbl", 1)).toBe("Best time");
  });
});

test.describe("Faixas de idade (A a L)", () => {
  test("12 faixas de 5 em 5 anos, a última 70+", async () => {
    const faixas = await pagina.evaluate(() => window.__SRG_TESTE__.fn.FAIXAS.map((x) => x.label));
    expect(faixas).toHaveLength(12);
    expect(faixas[0]).toBe("Cat. A · 15–19 anos");
    expect(faixas[1]).toBe("Cat. B · 20–24 anos");
    expect(faixas[11]).toBe("Cat. L · 70+ anos");
  });

  test("cada idade cai na faixa certa, inclusive nas viradas", async () => {
    const casos = { 10: "A", 15: "A", 19: "A", 20: "B", 24: "B", 25: "C", 44: "F", 45: "G", 69: "K", 70: "L", 95: "L" };
    for (const [i, letra] of Object.entries(casos)) expect((await f("faixaDe", { i: +i })).letra, "idade " + i).toBe(letra);
  });

  test("idade pela data de nascimento, contando o aniversário", async () => {
    const r = await pagina.evaluate(() => {
      const fn = window.__SRG_TESTE__.fn, h = new Date(), iso = (d) => d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      const hoje20 = new Date(h.getFullYear() - 20, h.getMonth(), h.getDate());
      const amanha20 = new Date(h.getFullYear() - 20, h.getMonth(), h.getDate() + 1);
      const ontem20 = new Date(h.getFullYear() - 20, h.getMonth(), h.getDate() - 1);
      return [fn.idadeDe(iso(hoje20)), fn.idadeDe(iso(amanha20)), fn.idadeDe(iso(ontem20))];
    });
    expect(r).toEqual([20, 19, 20]);
  });

  test("título da categoria no ranking e no telão", async () => {
    expect(await f("rotuloCategoria", "T", "todas", 500, "__all")).toEqual(["Geral · todos os atletas", "500m"]);
    expect(await f("rotuloCategoria", "M", "B", 1000, "Itajaí")).toEqual(["Masculino", "Cat. B · 20–24 anos", "1.000m", "Itajaí"]);
    expect(await f("rotuloCategoria", "T", "C", 1)).toEqual(["Masculino e feminino", "Cat. C · 25–29 anos", "Best time"]);
  });
});

test.describe("Textos e segurança", () => {
  test("escapa HTML (um nome não consegue injetar código na página)", async () => {
    expect(await f("esc", '<img src=x onerror="alert(1)">')).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(await f("esc", "D'Ávila & Cia")).toBe("D&#39;Ávila &amp; Cia");
  });

  test("busca ignora acento e maiúscula", async () => {
    expect(await f("normal", "João Ávila")).toBe("joao avila");
    expect(await f("slug", "Balneário Camboriú")).toBe("balneario-camboriu");
  });

  test("iniciais do avatar e nome curto", async () => {
    expect(await f("iniciais", "Prof.ª Daniela Hoepers")).toBe("DH");
    expect(await f("iniciais", "Prof. Maurício Lenzi")).toBe("ML");
    expect(await f("iniciais", "Professor Itajaí")).toBe("PI");
    expect(await f("iniciais", "Ana")).toBe("A");
    expect(await f("curto", "Maurício Lenzi da Silva")).toBe("Maurício Silva");
    expect(await f("curto", "Jhonatan da Silva")).toBe("Jhonatan Silva");
    expect(await f("curto", "James Renato Pereira Júnior")).toBe("James Pereira Júnior");
    expect(await f("curto", "Daniel Berton")).toBe("Daniel Berton");
    expect(await f("curto", "Maurício")).toBe("Maurício");
    expect(await f("curto", "Prof. Maurício Lenzi")).toBe("Prof. Maurício"); // demonstração
    expect(await f("iniciais", "James Renato Pereira Júnior")).toBe("JP");
    expect(await f("iniciais", "Jhonatan da Silva")).toBe("JS");
    expect(await f("primeiro", "Lucas B.")).toBe("Lucas");
  });
});
