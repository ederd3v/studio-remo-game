// Telão (modo TV) em 1920×1080: top 5, troca automática de categoria, atualização sozinha.
import { test, expect, abrir, semRolagemLateral, chamar } from "./site.js";

test("abre pelo botão TV, grande, sem menu nem rodapé, com os 5 primeiros", async ({ page, semear }) => {
  await semear();
  await abrir(page, "ranking");
  await page.locator("#tv-btn").click();
  await expect(page.locator('.view.is-active[data-view="tv"]')).toBeVisible();
  await expect(page.locator(".tabbar")).toBeHidden();
  await expect(page.locator(".foot")).toBeHidden();
  await expect(page.locator("#tv-cat")).toContainText("Geral");
  const nomes = await page.locator("#tv-lanes").innerText();
  expect(nomes).toMatch(/Lucas B\.[\s\S]*Pedro H\.[\s\S]*Gabriel S\.[\s\S]*Carlos M\.[\s\S]*Ana S\./);
  expect(nomes).not.toContain("Júlia"); // 6º lugar fica fora do top 5
  const { h, tela } = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, tela: innerHeight }));
  expect(h, "o telão não pode rolar").toBeLessThanOrEqual(tela + 1);
  await semRolagemLateral(page);
});

test("troca de categoria sozinha a cada 12 s e o botão liga/desliga", async ({ page, semear }) => {
  await semear();
  await page.clock.install();
  await abrir(page, "tv");
  const botao = page.locator("#tv-rodizio");
  await expect(botao).toHaveAttribute("aria-pressed", "true"); // liga sozinho ao abrir
  const antes = await page.locator("#tv-cat").textContent();
  await page.clock.runFor(12_500);
  await expect(page.locator("#tv-cat")).not.toHaveText(antes);
  await botao.dispatchEvent("click");
  await expect(botao).toHaveAttribute("aria-pressed", "false");
  const parada = await page.locator("#tv-cat").textContent();
  await page.clock.runFor(30_000);
  await expect(page.locator("#tv-cat")).toHaveText(parada);
});

test("tempo lançado em outro aparelho aparece sozinho no telão (até 20 s)", async ({ page, banco, semear }) => {
  const ids = await semear();
  await page.clock.install();
  await abrir(page, "tv");
  await page.locator("#tv-rodizio").dispatchEvent("click"); // fica parado no Geral 500m
  await expect(page.locator("#tv-lanes")).not.toContainText("1:30.0");
  const tk = (await chamar(banco, "entrar", { p_professor: 1, p_pin: "2468" })).dados.token;
  await chamar(banco, "lancar_tempo", { p_token: tk, p_atleta: ids["Júlia Ávila"], p_dist: 500, p_t: 90 });
  await page.clock.runFor(21_000);
  await expect(page.locator("#tv-lanes")).toContainText("1:30.0");
  await expect(page.locator("#tv-lanes")).toContainText("Júlia Á.");
});

test("Sair da TV e a tecla Esc voltam ao ranking", async ({ page, semear }) => {
  await semear();
  await abrir(page, "tv");
  await page.mouse.move(200, 200); await page.mouse.move(240, 240); // como quem mexe o mouse: os botões aparecem
  await page.locator("#tv-sair").click();
  await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
  await abrir(page, "tv");
  await page.keyboard.press("Escape");
  await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
});

test("telão vazio mostra aviso, sem quebrar", async ({ page }) => {
  await abrir(page, "tv");
  await expect(page.locator('.view[data-view="tv"]')).toContainText(/Nenhum tempo/);
});

test("também cabe numa TV HD (1280×720)", async ({ page, semear }) => {
  await semear();
  await page.setViewportSize({ width: 1280, height: 720 });
  await abrir(page, "tv");
  const { h, tela } = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, tela: innerHeight }));
  expect(h).toBeLessThanOrEqual(tela + 1);
  await semRolagemLateral(page);
});

test("os botões do telão somem parados e voltam com mouse ou toque", async ({ page, semear }) => {
  await semear();
  await page.clock.install();
  await abrir(page, "tv");
  await page.clock.runFor(3_000);
  await expect(page.locator("body")).toHaveClass(/tv-ocioso/); // tela limpa
  await page.mouse.move(300, 300); await page.mouse.move(320, 320);
  await expect(page.locator("body")).not.toHaveClass(/tv-ocioso/);
  await page.clock.runFor(3_000);
  await expect(page.locator("body")).toHaveClass(/tv-ocioso/);
  await page.locator("body").dispatchEvent("pointerdown"); // toque na tela
  await expect(page.locator("body")).not.toHaveClass(/tv-ocioso/);
});
