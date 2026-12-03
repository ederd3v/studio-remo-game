// Abre o site OFICIAL (não a demonstração) com as chamadas ao Supabase desviadas para um banco de
// teste (PGlite + supabase/schema.sql). Também reprova qualquer teste que gere erro no console.
import { test as base, expect } from "@playwright/test";
import { novoBanco, chamar, PIN_TESTE } from "./banco-teste.js";

export { expect, PIN_TESTE, chamar };

// atletas de exemplo: [nome, sexo, nascimento, unidade, { 500: [tempos], 1000: [...], 1: [...] }]
export const ELENCO = [
  ["Lucas Boabaid", "M", "2003-03-10", "ITJ", { 500: [104.2, 101.0, 98.0], 1000: [212.4] }],
  ["Pedro Hoffmann", "M", "2004-06-01", "ITJ", { 500: [99.4] }],
  ["Gabriel Souza", "M", "2001-01-20", "ITJ", { 500: [101.2], 1: [95.5] }],
  ["Ana Paula Souza", "F", "2002-08-15", "ITJ", { 500: [110.3], 1000: [230.1] }],
  ["Júlia Ávila", "F", "1995-11-30", "ITJ", { 500: [112.0] }],
  ["Carlos Mendes", "M", "1980-02-02", "ITJ", { 500: [105.0] }],
];

export const test = base.extend({
  banco: async ({}, use) => { await use(await novoBanco()); },

  // page já com o desvio do banco e a vigilância de erros
  page: async ({ page, banco }, use, info) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push("erro de script: " + e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push("console: " + m.text()); });
    page.desligado = false; // true = simula banco fora do ar
    await page.route(/supabase\.co\//, async (route) => {
      const url = new URL(route.request().url());
      const fn = (url.pathname.match(/\/rest\/v1\/rpc\/([a-z_]+)$/) || [])[1];
      if (page.desligado || !fn) return route.abort("internetdisconnected");
      const r = await chamar(banco, fn, JSON.parse(route.request().postData() || "{}"));
      if (r.ok) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(r.dados ?? null) });
      return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "P0001", message: r.erro }) });
    });
    page.on("dialog", (d) => { page.ultimoDialogo = d.message(); return page.respostaDialogo === false ? d.dismiss() : d.accept(); });
    await use(page);
    expect(erros, "a página não pode ter erro no console").toEqual([]);
    if (info.status !== info.expectedStatus) info.attach("erros", { body: erros.join("\n") });
  },

  // cria o elenco de exemplo no banco de teste
  semear: async ({ banco }, use) => {
    await use(async (elenco = ELENCO) => {
      const tk = (await chamar(banco, "entrar", { p_professor: 2, p_pin: "1357" })).dados.token;
      const ids = {};
      for (const [nome, s, nasc, u, tempos] of elenco) {
        const a = (await chamar(banco, "cadastrar_atleta", { p_token: tk, p_nome: nome, p_sexo: s, p_nasc: nasc, p_unidade: u })).dados;
        ids[nome] = a.id;
        for (const [dist, lista] of Object.entries(tempos)) for (const t of lista) await chamar(banco, "lancar_tempo", { p_token: tk, p_atleta: a.id, p_dist: +dist, p_t: t });
      }
      return ids;
    });
  },
});

// abre uma rota e espera o site carregar os dados do banco
export async function abrir(page, rota = "ranking") {
  await page.goto("/#/" + rota);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(`.view.is-active[data-view="${rota.split("/")[0]}"]`)).toBeVisible();
}

// a página não pode rolar para o lado
export async function semRolagemLateral(page) {
  const { larg, tela } = await page.evaluate(() => ({ larg: document.documentElement.scrollWidth, tela: document.documentElement.clientWidth }));
  expect(larg, "a página rola para o lado").toBeLessThanOrEqual(tela);
}

// digita o PIN no teclado da tela
export async function digitarPin(page, pin) {
  for (const d of pin) await page.locator(`.key[data-k="${d}"]`).click();
}

export async function entrarComoProfessor(page, nome = "Prof. Teste", pin = PIN_TESTE) {
  await abrir(page, "professor");
  await page.locator(".profopt", { hasText: nome }).first().click();
  await digitarPin(page, pin);
  await expect(page.locator("#pf-sair")).toBeVisible();
}
