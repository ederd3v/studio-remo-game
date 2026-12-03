// Copia o site (a raiz do repositório) para app/www, que é o que vai dentro do app.
// Rodar antes de cada build: `npm run site` (o `npm run ios` já faz isso).
// Fica de fora o que é só do navegador (sw.js) e as ferramentas (dev/, tests/).
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(APP, "..");
const WWW = join(APP, "www");
const ITENS = ["index.html", "privacidade.html", "manifest.webmanifest", "assets"];

rmSync(WWW, { recursive: true, force: true });
mkdirSync(WWW, { recursive: true });
for (const item of ITENS) {
  const de = join(RAIZ, item);
  if (!existsSync(de)) throw new Error("não achei " + item + " na raiz do repositório");
  cpSync(de, join(WWW, item), { recursive: true });
}
// a ponte do Capacitor (registerPlugin): só no app, carregada antes do app.js
cpSync(join(APP, "node_modules/@capacitor/core/dist/capacitor.js"), join(WWW, "assets/capacitor.js"));
const idx = join(WWW, "index.html"), html = readFileSync(idx, "utf8");
const comPonte = html.replace('<script src="assets/config.js', '<script src="assets/capacitor.js"></script>\n<script src="assets/config.js');
if (comPonte === html) throw new Error("não achei o <script> do config.js no index.html");
writeFileSync(idx, comPonte);
console.log("site copiado para app/www:", ITENS.join(", "));
