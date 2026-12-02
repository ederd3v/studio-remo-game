// App da loja (Capacitor): o site rodando dentro do app do iPhone, com os plugins nativos simulados.
// E o que mudou no navegador por causa das lojas (política de privacidade).
import { test, expect, abrir } from "./site.js";

const TOKEN = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

// finge o window.Capacitor que o app do iPhone injeta (com Share, Filesystem, Haptics e avisos)
async function comoApp(page, permissao = "prompt") {
  await page.addInitScript(([token, perm]) => {
    const chamadas = (window.__chamadas = []);
    const ouvintes = {};
    window.__permissao = perm;
    const plugins = {
      PushNotifications: {
        checkPermissions: async () => ({ receive: window.__permissao }),
        requestPermissions: async () => { chamadas.push(["pediu permissão"]); if (window.__permissao === "prompt") window.__permissao = "granted"; return { receive: window.__permissao }; },
        register: async () => { setTimeout(() => (ouvintes.registration || []).forEach((f) => f({ value: token })), 20); },
        addListener: async (ev, fn) => {
          (ouvintes[ev] = ouvintes[ev] || []).push(fn);
          return { remove: async () => { ouvintes[ev] = ouvintes[ev].filter((x) => x !== fn); } };
        },
      },
      Share: { share: async (o) => { chamadas.push(["share", o.files, o.text]); return {}; } },
      Filesystem: { writeFile: async (o) => { chamadas.push(["writeFile", o.path, o.directory, o.data.length > 1000]); return { uri: "file:///cache/" + o.path }; } },
      Haptics: { notification: async (o) => { chamadas.push(["haptics", o.type]); } },
    };
    window.__tocarAviso = (atleta) => (ouvintes.pushNotificationActionPerformed || []).forEach((f) => f({ notification: { data: { atleta } } }));
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", isPluginAvailable: (n) => n in plugins, registerPlugin: (n) => plugins[n] };
  }, [TOKEN, permissao]);
}
const aparelhos = async (banco) => (await banco.query("select token, plataforma, atleta from public.aparelhos")).rows;

test.describe("dentro do app", () => {
  test("não mostra o aviso de instalar nem o telão", async ({ page }) => {
    await comoApp(page);
    await abrir(page, "ranking");
    await expect(page.locator("html")).toHaveClass(/nativo/);
    await page.waitForTimeout(4600); // o aviso de instalar aparece aos 4 s no navegador
    await expect(page.locator(".app-aviso")).toHaveCount(0);
    await page.goto("/#/tv");
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
    await expect(page.locator("body")).not.toHaveClass(/modo-tv/);
  });

  test("'Sou eu' + 'Me avisar' grava o aparelho no banco; desligar apaga", async ({ page, banco, semear }) => {
    const ids = await semear();
    await comoApp(page);
    await abrir(page, "progresso/" + ids["Lucas Boabaid"]);
    await expect(page.locator("[data-avisos]")).toHaveCount(0); // só aparece para quem marcou "Sou eu"
    await page.locator("[data-sou-eu]").click();
    const btn = page.locator("[data-avisos]");
    await expect(btn).toContainText("Avisar meus tempos novos");
    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    await expect(btn).toContainText("Avisos ligados");
    expect(await aparelhos(banco)).toEqual([{ token: TOKEN, plataforma: "ios", atleta: ids["Lucas Boabaid"] }]);
    expect(await page.evaluate(() => window.__chamadas.map((c) => c[0]))).toContain("pediu permissão");

    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => aparelhos(banco)).toEqual([]);
  });

  test("desmarcar o 'Sou eu' desliga os avisos", async ({ page, banco, semear }) => {
    const ids = await semear();
    await comoApp(page, "granted");
    await abrir(page, "progresso/" + ids["Ana Paula Souza"]);
    await page.locator("[data-sou-eu]").click();
    await page.locator("[data-avisos]").click();
    await expect(page.locator("[data-avisos]")).toHaveAttribute("aria-pressed", "true");
    await page.locator("[data-sou-eu]").click();
    await expect(page.locator("[data-avisos]")).toHaveCount(0);
    await expect.poll(() => aparelhos(banco)).toEqual([]);
  });

  test("notificação bloqueada nos Ajustes: explica como liberar e não grava nada", async ({ page, banco, semear }) => {
    const ids = await semear();
    await comoApp(page, "denied");
    await abrir(page, "progresso/" + ids["Lucas Boabaid"]);
    await page.locator("[data-sou-eu]").click();
    await page.locator("[data-avisos]").click();
    await expect(page.locator("#toasts")).toContainText("Ajustes");
    await expect(page.locator("[data-avisos]")).toHaveAttribute("aria-pressed", "false");
    expect(await aparelhos(banco)).toEqual([]);
  });

  test("tocar no aviso abre o progresso do atleta", async ({ page, semear }) => {
    const ids = await semear();
    await comoApp(page);
    await abrir(page, "ranking");
    await page.evaluate((id) => window.__tocarAviso(id), ids["Pedro Hoffmann"]);
    await expect(page.locator('.view.is-active[data-view="progresso"]')).toContainText("Pedro H.");
  });

  test("card de recorde usa a folha de compartilhar do iPhone (sem o 'Baixar')", async ({ page, semear }) => {
    const ids = await semear();
    await comoApp(page);
    await abrir(page, "progresso/" + ids["Lucas Boabaid"]);
    await page.locator("[data-cartao-pg]").click();
    await expect(page.locator("#cartao")).not.toHaveClass(/is-carregando/);
    await expect(page.locator("#cartao-baixar")).toBeHidden();
    await page.locator("#cartao-enviar").click();
    await expect.poll(() => page.evaluate(() => window.__chamadas.filter((c) => c[0] === "share").length)).toBe(1);
    const [escrita, envio] = await page.evaluate(() => [window.__chamadas.find((c) => c[0] === "writeFile"), window.__chamadas.find((c) => c[0] === "share")]);
    expect(escrita[1]).toMatch(/^recorde-lucas-b.*\.png$/);
    expect(escrita[2]).toBe("CACHE");
    expect(escrita[3]).toBe(true); // a imagem foi junto
    expect(envio[1]).toEqual(["file:///cache/" + escrita[1]]);
    expect(envio[2]).toContain("Studio Remo Game");
  });
});

test.describe("no navegador", () => {
  test("sem botão de avisos (só existe no app)", async ({ page, semear }) => {
    const ids = await semear();
    await abrir(page, "progresso/" + ids["Lucas Boabaid"]);
    await page.locator("[data-sou-eu]").click();
    await expect(page.locator("[data-sou-eu]")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-avisos]")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveClass(/nativo/);
  });

  test("o rodapé leva à política de privacidade, que abre e volta para o ranking", async ({ page }) => {
    await abrir(page, "ranking");
    await page.locator(".foot__link").click();
    await expect(page).toHaveURL(/privacidade\.html$/);
    await expect(page.locator("h1")).toHaveText("Política de privacidade");
    await expect(page.locator("main")).toContainText("Supabase");
    await page.locator(".priv__voltar").click();
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
  });
});
