// Meu progresso: perfil do atleta, gráfico, "Sou eu" e o card "Você" no ranking.
import { test, expect, abrir, semRolagemLateral, chamar, PIN_TESTE } from "./site.js";

const pg = (page) => page.locator('.view[data-view="progresso"]');

test("sem atletas: explica que o professor precisa cadastrar", async ({ page }) => {
  await abrir(page, "progresso");
  await expect(pg(page)).toContainText("Nenhum atleta cadastrado ainda");
});

test("escolher o atleta mostra o perfil, a evolução e o histórico", async ({ page, semear }) => {
  await semear();
  await abrir(page, "progresso");
  const valor = await page.locator("#pg-atleta option", { hasText: "Lucas B." }).getAttribute("value");
  await page.locator("#pg-atleta").selectOption(valor);
  await expect(pg(page)).toContainText("Lucas B.");
  await expect(pg(page)).toContainText("1:38.0"); // melhor 500m
  await expect(pg(page)).toContainText("4 testes"); // 3 no 500m + 1 no 1.000m
  await expect(pg(page).locator("svg[role=img]").first()).toBeVisible(); // gráfico de evolução
  await semRolagemLateral(page);
});

test("trocar a categoria do gráfico; categoria sem tempo fica desligada", async ({ page, semear }) => {
  const ids = await semear();
  await abrir(page, "progresso/" + ids["Lucas Boabaid"]);
  await page.locator('#pg-dist button[data-d="1000"]').click();
  await expect(page.locator('#pg-dist button[data-d="1000"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#pg-dist button[data-d="1"]')).toBeDisabled();
});

test("'Sou eu' liga o card Você no ranking e lembra depois", async ({ page, semear }) => {
  const ids = await semear();
  await abrir(page, "progresso/" + ids["Ana Paula Souza"]);
  await page.locator("[data-sou-eu]").click();
  await expect(page.locator("[data-sou-eu]")).toHaveAttribute("aria-pressed", "true");
  await abrir(page, "ranking");
  await expect(page.locator("#voce")).toBeVisible();
  await expect(page.locator("#voce")).toContainText(/Ana|5º/);
  await page.reload();
  await expect(page.locator("#voce")).toBeVisible();
});

test("perfil de atleta que não existe não quebra a página", async ({ page, semear }) => {
  await semear();
  await abrir(page, "progresso/00000000-0000-0000-0000-000000000000");
  await expect(pg(page)).toBeVisible();
  await semRolagemLateral(page);
});

test("dois atletas com o mesmo nome curto: a idade diferencia na lista", async ({ page, banco }) => {
  const tk = (await chamar(banco, "entrar", { p_professor: 1, p_pin: PIN_TESTE })).dados.token;
  await chamar(banco, "cadastrar_atleta", { p_token: tk, p_nome: "Lucas Boabaid", p_sexo: "M", p_nasc: "2003-03-10", p_unidade: "ITJ" });
  await chamar(banco, "cadastrar_atleta", { p_token: tk, p_nome: "Lucas Bernardes", p_sexo: "M", p_nasc: "1980-03-10", p_unidade: "ITJ" });
  await abrir(page, "progresso");
  const opcoes = await page.locator("#pg-atleta option").allTextContents();
  expect(opcoes).toHaveLength(2);
  expect(opcoes[0]).toMatch(/^Lucas B\. · \d+ anos$/);
  expect(opcoes[1]).toMatch(/^Lucas B\. · \d+ anos$/);
  expect(opcoes[0]).not.toBe(opcoes[1]);
});
