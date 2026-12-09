// Gera os prints das lojas (App Store e Play Store), a imagem de destaque e o ícone da Play.
//   node lojas/gerar-prints.mjs        (precisa do `npm install` da raiz e do Google Chrome)
// Usa o banco de TESTE (PGlite) com atletas fictícios: nada encosta no banco do cliente.
// O site roda "como app" (Capacitor simulado): sem aviso de instalar, com o botão de avisos.
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { novoBanco, chamar, PIN_TESTE } from "../tests/banco-teste.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SAIDA = join(RAIZ, "lojas", "prints");
const DIA = 864e5;

/* ---------- banco de teste com um elenco fictício ---------- */
const db = await novoBanco();
await db.exec(`update public.professores set nome = 'Rafael Costa' where nome = 'Prof. Teste Itajaí';
               update public.professores set nome = 'Camila Rocha' where nome = 'Prof. Teste Itajaí 2';`);
const tk = (await chamar(db, "entrar", { p_professor: 1, p_pin: PIN_TESTE })).dados.token;
// [nome, sexo, nascimento, unidade, { dist: [tempos do mais antigo ao mais novo] }, professor que lançou (1 ou 2)]
// desde 03/12/2026 só Itajaí: todos em ITJ, metade lançada por cada professor
const ELENCO = [
  ["Bruno Carvalho", "M", "2002-04-12", "ITJ", { 500: [104.6, 102.9, 101.8, 99.7, 98.9, 97.4, 96.8, 95.8], 1000: [218.4, 214.0, 209.6, 205.1], 1: [99.0, 96.2] }],
  ["Mateus Fernandes", "M", "1999-09-03", "ITJ", { 500: [97.0, 94.8, 93.1], 1000: [201.3, 198.0] }, 2],
  ["Gustavo Lima", "M", "2004-01-22", "ITJ", { 500: [99.5, 95.2, 94.4], 1000: [204.8] }],
  ["Thiago Moreira", "M", "1995-06-30", "ITJ", { 500: [98.2, 96.0, 95.1] }],
  ["Felipe Andrade", "M", "2001-11-14", "ITJ", { 500: [103.1, 100.4, 97.9], 1: [94.0] }],
  ["Rodrigo Pires", "M", "1988-03-08", "ITJ", { 500: [101.5, 99.0], 1000: [210.2] }, 2],
  ["Eduardo Nunes", "M", "1979-12-01", "ITJ", { 500: [106.0, 103.3] }],
  ["Leonardo Prado", "M", "2006-05-19", "ITJ", { 500: [105.4, 101.9] }],
  ["Vinícius Ramos", "M", "1992-07-25", "ITJ", { 500: [102.7, 100.1], 1: [97.5] }, 2],
  ["André Teixeira", "M", "1984-02-17", "ITJ", { 500: [107.8, 104.9] }],
  ["Mariana Duarte", "F", "2000-08-09", "ITJ", { 500: [112.4, 109.8, 107.6], 1000: [232.5] }],
  ["Larissa Monteiro", "F", "1997-10-28", "ITJ", { 500: [110.1, 108.3] }, 2],
  ["Beatriz Campos", "F", "2003-03-15", "ITJ", { 500: [114.6, 111.0, 109.2] }],
  ["Juliana Freitas", "F", "1990-01-04", "ITJ", { 500: [113.8, 112.1], 1000: [238.9] }],
  ["Camila Barros", "F", "1986-05-21", "ITJ", { 500: [116.0, 114.2] }, 2],
  ["Patrícia Gomes", "F", "1975-09-12", "ITJ", { 500: [119.5, 117.3] }],
  ["Fernanda Azevedo", "F", "2005-12-30", "ITJ", { 500: [115.2, 111.7] }],
];
const ids = {};
for (const [nome, s, nasc, u, tempos, prof = 1] of ELENCO) {
  ids[nome] = (await chamar(db, "cadastrar_atleta", { p_token: tk, p_nome: nome, p_sexo: s, p_nasc: nasc, p_unidade: u })).dados.id;
  for (const [dist, lista] of Object.entries(tempos)) {
    // espalha os testes pelos últimos meses (o gráfico de evolução precisa de datas diferentes)
    for (let i = 0; i < lista.length; i++) {
      const quando = new Date(Date.now() - (lista.length - 1 - i) * 21 * DIA - (+dist % 7) * DIA);
      await db.query(`insert into public.tempos (atleta, dist, t, professor, data) values ($1, $2, $3, $4, $5)`,
        [ids[nome], +dist, lista[i], prof, quando.toISOString()]);
    }
  }
}
const EU = ids["Bruno Carvalho"];

/* ---------- servidor do site (e das páginas de montagem) ---------- */
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const fotos = {}; // prints crus, servidos para as páginas de montagem
const paginas = {};
const servidor = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (fotos[p]) return res.writeHead(200, { "Content-Type": "image/png" }).end(fotos[p]);
  if (paginas[p]) return res.writeHead(200, { "Content-Type": TIPOS[".html"] }).end(paginas[p]);
  const arq = normalize(join(RAIZ, p.endsWith("/") ? p + "index.html" : p));
  if (!arq.startsWith(normalize(RAIZ))) return res.writeHead(403).end();
  let dados;
  try { dados = await readFile(arq); } catch { return res.writeHead(404).end(); }
  res.writeHead(200, { "Content-Type": TIPOS[extname(arq)] || "application/octet-stream", "Cache-Control": "no-store" }).end(dados);
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const BASE = "http://127.0.0.1:" + servidor.address().port;

/* ---------- navegador "como app" ---------- */
const navegador = await chromium.launch({ channel: "chrome" });
async function abrirComoApp(viewport) {
  const ctx = await navegador.newContext({ viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block" });
  await ctx.addInitScript(([eu]) => {
    const pl = {
      PushNotifications: { checkPermissions: async () => ({ receive: "granted" }), requestPermissions: async () => ({ receive: "granted" }), register: async () => {}, addListener: async () => ({ remove: async () => {} }) },
      Share: { share: async () => ({}) }, Filesystem: { writeFile: async () => ({ uri: "" }) }, Haptics: { notification: async () => {} },
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", isPluginAvailable: (n) => n in pl, registerPlugin: (n) => pl[n] };
    localStorage.setItem("srg-eu", eu);
    localStorage.setItem("srg-avisos", JSON.stringify({ atleta: eu, token: "x".repeat(64) }));
  }, [EU]);
  const page = await ctx.newPage();
  await page.route(/supabase\.co\//, async (route) => {
    const fn = (new URL(route.request().url()).pathname.match(/rpc\/([a-z_]+)$/) || [])[1];
    const r = await chamar(db, fn, JSON.parse(route.request().postData() || "{}"));
    route.fulfill({ status: r.ok ? 200 : 400, contentType: "application/json", body: JSON.stringify(r.ok ? r.dados ?? null : { message: r.erro }) });
  });
  return page;
}
async function ir(page, rota) {
  await page.goto("about:blank"); // recarrega de verdade (fecha o card e zera a rolagem)
  await page.goto(BASE + "/#/" + rota);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1600); // animações de entrada
}

// as telas, na ordem da loja: [arquivo, título, subtítulo, como chegar]
const TELAS = [
  ["1-ranking", "O ranking do Studio Remo", "500m, 1.000m e Best time, por sexo e idade", async (p) => { await ir(p, "ranking"); }],
  ["2-progresso", "Sua evolução a cada treino", "Nível, XP, conquistas e recordes batidos", async (p) => { await ir(p, "progresso/" + EU); }],
  ["3-grafico", "Cada segundo conta", "O gráfico mostra o quanto você já melhorou", async (p) => {
    await ir(p, "progresso/" + EU);
    await p.locator('#pg svg[role="img"]').first().scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollBy(0, -140));
    await p.waitForTimeout(900);
  }],
  ["4-card", "Bateu recorde? Compartilha", "Card pronto para o story e o status", async (p) => {
    await ir(p, "progresso/" + EU);
    await p.locator("[data-cartao-pg]").click();
    await p.locator("#cartao:not(.is-carregando)").waitFor();
    await p.waitForTimeout(900);
  }],
  ["5-professor", "O professor lança, o ranking atualiza", "Na hora, no celular e no telão da academia", async (p) => {
    await ir(p, "professor");
    await p.locator(".profopt", { hasText: "Rafael Costa" }).first().click();
    for (const d of PIN_TESTE) await p.locator(`.key[data-k="${d}"]`).click();
    await p.locator("#pf-sair").waitFor();
    const v = await p.locator("#l-atleta option", { hasText: "Felipe Andrade" }).getAttribute("value");
    await p.locator("#l-atleta").selectOption(v);
    await p.locator("#l-tempo").fill("1:36.4");
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(900);
  }],
];

/* ---------- moldura: fundo preto, título verde, o print com contorno ---------- */
function moldura({ larg, alt, img, titulo, sub, topo, escala }) {
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/styles.css"><style>
    html,body{margin:0;width:${larg}px;height:${alt}px;overflow:hidden;background:#000}
    body{background:radial-gradient(120% 60% at 50% 0%,#0b2a10 0%,#000 70%)}
    .t{position:absolute;left:0;right:0;top:${topo * 0.22}px;text-align:center;padding:0 60px}
    .t h1{font-family:"Bebas Neue",Impact,sans-serif;font-weight:400;color:#00FC27;letter-spacing:.03em;line-height:.95;margin:0;font-size:${Math.round(larg * 0.095)}px;text-shadow:0 0 40px rgba(0,252,39,.35)}
    .t p{font-family:"IBM Plex Sans",sans-serif;color:#DCE8DF;margin:${Math.round(larg * 0.018)}px 0 0;font-size:${Math.round(larg * 0.034)}px}
    .f{position:absolute;left:50%;top:${topo}px;transform:translateX(-50%);width:${escala}px;border-radius:${Math.round(larg * 0.05)}px;overflow:hidden;
       box-shadow:0 0 0 ${Math.max(3, Math.round(larg * 0.003))}px #32D94B,0 30px 120px -20px rgba(50,217,75,.45)}
    .f img{display:block;width:100%}
  </style></head><body><div class="t"><h1>${titulo}</h1><p>${sub}</p></div><div class="f"><img src="${img}"></div></body></html>`;
}

async function montar(nome, raw, cfg) {
  fotos["/__foto/" + nome + ".png"] = raw;
  paginas["/__m/" + nome] = moldura({ ...cfg, img: "/__foto/" + nome + ".png" });
  const p = await navegador.newPage({ viewport: { width: cfg.larg, height: cfg.alt }, deviceScaleFactor: 1 });
  await p.goto(BASE + "/__m/" + nome);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  const png = await p.screenshot({ type: "png" });
  await p.close();
  return png;
}

// App Store: iPhone 6,9" = 1290×2796 (tela 430×932 @3). Play Store: 1080×1920 (no máximo 2:1), tela 375×700 @3.
const LOJAS = [
  { pasta: "app-store", viewport: { width: 430, height: 932 }, larg: 1290, alt: 2796, topo: 470, escala: 1040 },
  { pasta: "play-store", viewport: { width: 375, height: 700 }, larg: 1080, alt: 1920, topo: 330, escala: 830 },
];
for (const loja of LOJAS) {
  await mkdir(join(SAIDA, loja.pasta), { recursive: true });
  const page = await abrirComoApp(loja.viewport);
  for (const [arq, titulo, sub, chegar] of TELAS) {
    await chegar(page);
    const raw = await page.screenshot({ type: "png" });
    const png = await montar(loja.pasta + "-" + arq, raw, { larg: loja.larg, alt: loja.alt, topo: loja.topo, escala: loja.escala, titulo, sub });
    await writeFile(join(SAIDA, loja.pasta, arq + ".png"), png);
    console.log("ok", loja.pasta, arq);
  }
  await page.context().close();
}

/* ---------- Play Store: imagem de destaque 1024×500 e ícone 512×512 ---------- */
paginas["/__destaque"] = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/styles.css"><style>
  html,body{margin:0;width:1024px;height:500px;overflow:hidden;background:radial-gradient(90% 120% at 30% 40%,#0b2a10 0%,#000 75%)}
  .d{position:absolute;inset:26px;border:3px solid #32D94B;border-radius:28px;display:flex;flex-direction:column;justify-content:center;padding:0 64px}
  .d svg[data-logo]{width:560px;height:auto;display:block}
  .d p{font-family:"IBM Plex Sans",sans-serif;color:#DCE8DF;font-size:26px;margin:26px 0 0}
  .d b{color:#00FC27;font-weight:600}
</style></head><body><div class="d"><svg data-logo="" aria-label="Studio Remo Game"></svg>
  <p><b>Ranking de remo indoor</b> · Itajaí · Navegantes · Balneário Camboriú</p></div>
  <script src="/assets/logo.js"></script></body></html>`;
{
  const p = await navegador.newPage({ viewport: { width: 1024, height: 500 } });
  await p.goto(BASE + "/__destaque");
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => window.SRGLogo && window.SRGLogo.desenharTodos());
  await p.waitForTimeout(800);
  await writeFile(join(SAIDA, "play-store", "destaque-1024x500.png"), await p.screenshot({ type: "png" }));
  const svg = await readFile(join(RAIZ, "assets/icones/icone-mascara.svg"), "utf8");
  await p.setViewportSize({ width: 512, height: 512 });
  await p.setContent(`<html><body style="margin:0;width:512px;height:512px;background:#000">${svg.replace("<svg ", '<svg width="512" height="512" ')}</body></html>`);
  await writeFile(join(SAIDA, "play-store", "icone-512.png"), await p.screenshot({ type: "png" }));
  await p.close();
  console.log("ok destaque e ícone");
}

await navegador.close();
servidor.close();
