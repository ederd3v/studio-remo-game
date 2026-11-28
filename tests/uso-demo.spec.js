// Demonstração (?demo): dados fictícios, sem banco. Continua existindo para mostrar o site cheio.
import { test, expect, semRolagemLateral } from "./site.js";

test("?demo mostra dados fictícios, avisa no rodapé e não chama o banco", async ({ page }) => {
  let chamouBanco = false;
  page.on("request", (r) => { if (/supabase\.co/.test(r.url())) chamouBanco = true; });
  await page.goto("/?demo#/ranking");
  await expect(page.locator("#rk-info")).toContainText(/\d+ atletas/);
  await expect(page.locator(".foot")).toContainText("Mockup de interface");
  await expect(page.locator('[data-route="escopo"]').first()).toBeAttached();
  await semRolagemLateral(page);
  expect(chamouBanco).toBe(false);
});

test("?demo: qualquer PIN entra e Restaurar demo funciona", async ({ page }) => {
  await page.goto("/?demo#/professor");
  for (const d of "1111") await page.locator(`.key[data-k="${d}"]`).click();
  await expect(page.locator("#pf-sair")).toBeVisible();
  await page.locator("#pf-reset").click();
  await expect(page.locator("#toasts")).toContainText("Demonstração restaurada");
});

test("?demo: a página Escopo abre", async ({ page }) => {
  await page.goto("/?demo#/escopo");
  await expect(page.locator('.view.is-active[data-view="escopo"]')).toBeVisible();
});
