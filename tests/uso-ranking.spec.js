// Ranking oficial: lista, pódio, filtros, busca, categorias, recordes e card de compartilhar.
import { test, expect, abrir, semRolagemLateral } from "./site.js";

const ranking = (page) => page.locator('.view[data-view="ranking"]');
// abre a gaveta de filtros no celular; no computador os filtros já estão à vista
async function filtro(page, info, seletor) {
  if (info.project.name === "celular" && !(await page.locator("#folha").isVisible())) {
    await page.locator("#mf-resumo").click();
    await expect(page.locator("#folha")).toBeVisible();
  }
  await page.locator("#mf " + seletor).click();
}
async function fecharFiltros(page, info) {
  if (info.project.name === "celular") { await page.locator("#folha-ver").click(); await expect(page.locator("#folha")).toBeHidden(); }
}
// nomes na ordem em que aparecem (pódio + lista, ou tabela)
// (o pódio fica 2º | 1º | 3º na tela, como um pódio de verdade: aqui ele é lido pela posição)
const ordem = (page) => page.evaluate(() => {
  const limpo = (e) => e.textContent.replace(/[^\p{L}.]/gu, "");
  const podio = [1, 2, 3].map((n) => document.querySelector(`.view[data-view="ranking"] .pod--${n} .pod__nome`)).filter((e) => e && e.offsetParent);
  const lista = [...document.querySelectorAll("#tablehost td.nome a.alink, #tablehost .rrow__who b")].filter((e) => e.offsetParent);
  return [...podio, ...lista].map(limpo);
});

test("sem nenhum tempo: mensagem clara, sem quebrar", async ({ page }) => {
  await abrir(page, "ranking");
  await expect(ranking(page)).toContainText("Nenhum tempo lançado ainda");
  await semRolagemLateral(page);
});

test("abre no Geral, do mais rápido para o mais lento, só com nome curto", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  await expect(page.locator("#rk-info")).toContainText("6 atletas · Geral");
  const nomes = await ordem(page);
  expect(nomes).toEqual(["LucasB.", "PedroH.", "GabrielS.", "CarlosM.", "AnaS.", "JúliaÁ."]);
  await expect(ranking(page)).not.toContainText("Boabaid"); // sobrenome completo nunca aparece
  await expect(ranking(page)).toContainText("1:38.0"); // melhor tempo do Lucas (não o primeiro)
  await semRolagemLateral(page);
});

test("no celular aparece o pódio dos 3 primeiros", async ({ page, semear }, info) => {
  test.skip(info.project.name !== "celular", "pódio é do celular");
  await semear();
  await abrir(page, "ranking");
  await expect(page.locator(".pod")).toHaveCount(3);
  await expect(page.locator(".pod--1")).toContainText("Lucas");
});

test("busca pelo nome, sem precisar de acento", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  await page.locator("#rk-busca").fill("julia");
  await expect(page.locator("#tablehost")).toContainText("Júlia Á.");
  await expect(page.locator("#tablehost")).not.toContainText("Pedro");
  await page.locator("#rk-busca").fill("zzz");
  await expect(page.locator("#tablehost")).not.toContainText("Júlia");
  await page.locator("#rk-busca").fill("");
  await expect(ranking(page)).toContainText(/Pedro\s*H\./);
});

test("filtro por sexo, faixa de idade e unidade", async ({ page, semear }, info) => {
  await semear();
  await abrir(page, "ranking");
  await filtro(page, info, '[data-mf-s="F"]');
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("2 atletas · Feminino");
  expect((await ordem(page)).join()).not.toMatch(/Lucas|Pedro/);

  await filtro(page, info, '[data-mf-s="M"]');
  await filtro(page, info, '[data-mf-f="G"]'); // 45–49 anos
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("1 atleta · Masculino · Cat. G");
  await expect(ranking(page)).toContainText("Carlos M.");

  await filtro(page, info, '[data-mf-f="todas"]');
  await filtro(page, info, '[data-mf-u="Itajaí"]');
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("Itajaí");
  const nomes = (await ordem(page)).join();
  expect(nomes).toMatch(/Lucas/); expect(nomes).toMatch(/Gabriel/); expect(nomes).not.toMatch(/Pedro|Carlos/);
  await semRolagemLateral(page);
});

test("categorias 1.000m e Best time mostram só quem tem tempo nelas", async ({ page, semear }, info) => {
  await semear();
  await abrir(page, "ranking");
  await filtro(page, info, '[data-mf-d="1000"]');
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("2 atletas · Geral · todos os atletas · 1.000m");
  await expect(ranking(page)).toContainText("3:32.4");
  await filtro(page, info, '[data-mf-d="1"]');
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("1 atleta");
  await expect(ranking(page)).toContainText("Gabriel S.");
});

test("a gaveta de filtros do celular abre e fecha pelo X e pelo fundo", async ({ page, semear }, info) => {
  test.skip(info.project.name !== "celular", "gaveta é do celular");
  await semear();
  await abrir(page, "ranking");
  await page.locator("#mf-resumo").click();
  await expect(page.locator("#folha")).toBeVisible();
  await page.locator(".folha__x").click();
  await expect(page.locator("#folha")).toBeHidden();
  await page.locator("#mf-resumo").click();
  await page.locator(".folha__fundo").click({ position: { x: 20, y: 20 } });
  await expect(page.locator("#folha")).toBeHidden();
});

test("recordes da casa mostram o melhor tempo de cada categoria", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  const recs = page.locator("#rk-side");
  await expect(recs).toContainText("1:38.0");
  await expect(recs).toContainText("3:32.4");
  await expect(recs).toContainText("1:35.5");
});

test("botão Card monta a imagem do recorde e fecha", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  await page.locator("[data-cartao-rec]").first().click();
  await expect(page.locator("#cartao")).toBeVisible();
  await expect(page.locator("#cartao-img")).toHaveAttribute("src", /^(data:image|blob:)/);
  await page.locator(".cartao__x").click();
  await expect(page.locator("#cartao")).toBeHidden();
});

test("tocar no atleta abre o perfil dele", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  await page.locator('.view[data-view="ranking"] a[href^="#/progresso/"]', { hasText: "Pedro" }).first().click();
  await expect(page.locator('.view.is-active[data-view="progresso"]')).toContainText(/Pedro\s*H\./);
});

test("filtro de unidade mostra só Itajaí, Navegantes e Balneário Camboriú", async ({ page, semear }, info) => {
  await semear();
  await abrir(page, "ranking");
  const nomes = await page.locator("#mf-uni button").allTextContents();
  expect(nomes).toEqual(["Todas as unidades", "Itajaí", "Navegantes", "Balneário Camboriú"]);
  await filtro(page, info, '[data-mf-u="Navegantes"]');
  await fecharFiltros(page, info);
  await expect(page.locator("#rk-info")).toContainText("Navegantes");
  await semRolagemLateral(page);
});
