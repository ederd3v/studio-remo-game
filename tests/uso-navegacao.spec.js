// Navegação geral do site oficial: páginas, menu, tema, sem internet, acessibilidade.
import { test, expect, abrir, semRolagemLateral } from "./site.js";

const PAGINAS = [["ranking", "Ranking"], ["progresso", "Meu progresso"], ["professor", "Área do professor"]];

test.describe("Páginas e menu", () => {
  for (const [rota, titulo] of PAGINAS) {
    test(`${titulo}: abre sem erro, sem rolar para o lado e com o menu marcado`, async ({ page, semear }) => {
      await semear();
      await abrir(page, rota);
      await expect(page).toHaveTitle("Studio Remo Game · " + titulo);
      await expect(page.locator(`[data-route="${rota}"][aria-current="page"]`).first()).toBeAttached();
      await semRolagemLateral(page);
      // site oficial: nada de "mockup", "dados fictícios" nem "demonstração" à vista
      const texto = await page.locator("body").innerText();
      expect(texto).not.toMatch(/mockup|fictíci|demonstraç/i);
      await expect(page.locator('[data-route="escopo"]').first()).toBeHidden();
    });
  }

  test("o menu leva a cada página", async ({ page }, info) => {
    await abrir(page, "ranking");
    const menu = info.project.name === "celular" ? ".tabbar" : ".nav";
    for (const [rota] of [...PAGINAS.slice(1), PAGINAS[0]]) {
      await page.locator(`${menu} [data-route="${rota}"]`).click();
      await expect(page.locator(`.view.is-active[data-view="${rota}"]`)).toBeVisible();
      await expect(page).toHaveURL(new RegExp("#/" + rota));
    }
  });

  test("endereço desconhecido cai no ranking", async ({ page }) => {
    await page.goto("/#/qualquer-coisa");
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
  });

  test("a página Escopo (interna, de venda) não abre no site oficial", async ({ page }) => {
    await page.goto("/#/escopo");
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
  });

  test("o logo leva de volta ao ranking", async ({ page }) => {
    await abrir(page, "professor");
    await page.locator("a.brand").click();
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
  });

  test("botão de tema alterna claro/escuro e lembra ao voltar", async ({ page }) => {
    await abrir(page, "ranking");
    const tema = () => page.evaluate(() => document.documentElement.getAttribute("data-theme") || getComputedStyle(document.body).backgroundColor);
    const antes = await tema();
    await page.locator("#theme").click();
    const depois = await tema();
    expect(depois).not.toBe(antes);
    await page.reload();
    expect(await tema()).toBe(depois);
    await page.locator("#theme").click();
    expect(await tema()).not.toBe(depois);
  });
});

test.describe("Sem internet ou banco fora do ar", () => {
  test("avisa e não quebra a página", async ({ page }) => {
    page.desligado = true;
    await page.goto("/#/ranking");
    await expect(page.locator("#toasts")).toContainText("Sem conexão com o banco");
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
    await semRolagemLateral(page);
  });

  test("mostra a última cópia que o aparelho viu", async ({ page, semear }) => {
    await semear();
    await abrir(page, "ranking");
    const ranking = page.locator('.view[data-view="ranking"]');
    await expect(ranking).toContainText(/Pedro\s*H\./);
    page.desligado = true;
    await page.reload();
    await expect(ranking).toContainText(/Pedro\s*H\./);
  });

  test("volta a funcionar sozinho quando o banco volta", async ({ page, semear }) => {
    page.desligado = true;
    await page.goto("/#/ranking");
    await expect(page.locator("#toasts")).toContainText("Sem conexão");
    await semear();
    page.desligado = false;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.locator('.view[data-view="ranking"]')).toContainText(/Pedro\s*H\./);
  });
});

test.describe("Acessibilidade e toque", () => {
  test("todo botão e link tem nome (leitor de tela) e todo campo tem rótulo", async ({ page, semear }) => {
    await semear();
    for (const [rota] of PAGINAS) {
      await abrir(page, rota);
      const semNome = await page.evaluate(() => [...document.querySelectorAll(".view.is-active button, .view.is-active a, .view.is-active input, .view.is-active select, .tabbar a, .topbar a, .topbar button")]
        .filter((e) => e.offsetParent)
        .filter((e) => !(e.getAttribute("aria-label") || e.textContent.trim() || e.getAttribute("title") || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.getAttribute("placeholder")))
        .map((e) => e.outerHTML.slice(0, 80)));
      expect(semNome, rota).toEqual([]);
    }
  });

  test("no celular, os botões principais têm pelo menos 44 px (bom para o dedo)", async ({ page }, info) => {
    test.skip(info.project.name !== "celular", "só no celular");
    await abrir(page, "professor");
    const pequenos = await page.evaluate(() => [...document.querySelectorAll(".tabbar a, .key, .profopt, #theme")]
      .filter((e) => e.offsetParent)
      .map((e) => ({ e: e.textContent.trim() || e.getAttribute("aria-label"), h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width }))
      .filter((x) => x.h < 44 || x.w < 44));
    expect(pequenos).toEqual([]);
  });
});
