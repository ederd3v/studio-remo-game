// Gera RELATORIO-DE-TESTES.md a partir do resultado do Playwright (tests/relatorio.json).
// Uso: npm run test:relatorio
import { readFileSync, writeFileSync } from "node:fs";

const raiz = new URL("..", import.meta.url);
const r = JSON.parse(readFileSync(new URL("tests/relatorio.json", raiz), "utf8"));

const AREAS = {
  "banco.spec.js": "Banco de dados: PIN, bloqueio, sessão, cadastro, tempos, remoção e proteção das tabelas",
  "unidade.spec.js": "Funções de cálculo: tempo m:ss.d, split, watts, faixas de idade, textos e segurança (XSS)",
  "uso-navegacao.spec.js": "Navegação: páginas, menu, tema, sem internet, acessibilidade e toque",
  "uso-ranking.spec.js": "Ranking: ordem, pódio, busca, filtros, categorias, recordes e card",
  "uso-progresso.spec.js": "Meu progresso: perfil, gráfico, 'Sou eu' e card Você",
  "uso-professor.spec.js": "Área do professor: PIN, cadastro de atleta, lançar e tirar tempo, sessão",
  "uso-tv.spec.js": "Telão: top 5, troca automática, atualização sozinha, cabe na TV",
  "uso-demo.spec.js": "Demonstração (?demo) continua funcionando separada do oficial",
};
const PROJ = { unidade: "Node/Chrome", celular: "📱 Celular 375×812", computador: "💻 Computador 1280×800", tv: "📺 TV 1920×1080" };

// junta todos os testes: arquivo → título → { projeto: status }
const linhas = [];
function andar(suite, caminho, arquivo) {
  const arq = suite.file ? suite.file.split("/").pop() : arquivo;
  const titulo = suite.title && !suite.title.endsWith(".spec.js") ? [...caminho, suite.title] : caminho;
  for (const spec of suite.specs || []) {
    for (const t of spec.tests) {
      const ult = t.results[t.results.length - 1] || {};
      linhas.push({ arq, grupo: titulo.join(" › "), nome: spec.title, proj: t.projectName, status: t.status === "skipped" ? "pulado" : ult.status === "passed" ? "ok" : "falhou", ms: ult.duration || 0 });
    }
  }
  for (const s of suite.suites || []) andar(s, titulo, arq);
}
r.suites.forEach((s) => andar(s, [], s.file));

const conta = (f) => linhas.filter(f).length;
const total = conta((l) => l.status !== "pulado"), ok = conta((l) => l.status === "ok"), falhou = conta((l) => l.status === "falhou");
const agora = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
const arquivos = [...new Set(linhas.map((l) => l.arq))].sort((a, b) => Object.keys(AREAS).indexOf(a) - Object.keys(AREAS).indexOf(b));

let md = `# 🧪 Relatório de testes automáticos — Studio Remo Game

- **Gerado em:** ${agora} (horário de Brasília)
- **Ferramenta:** Playwright (Google Chrome de verdade) + PGlite (Postgres de teste com o mesmo \`supabase/schema.sql\` do site)
- **Resultado:** **${ok} de ${total} testes passaram** · ${falhou} falharam · ${arquivos.length} arquivos
- **Onde roda:** site **oficial** (não a demonstração), em celular 375×812, computador 1280×800 e TV 1920×1080
- **Segurança dos dados:** nenhum teste encosta no banco do cliente — as chamadas ao Supabase são desviadas para o banco de teste
- **Como gerar de novo:** \`npm install\` (uma vez) e \`npm run test:relatorio\`

## Resumo por área

| Arquivo de teste | O que cobre | Testes | Resultado |
|---|---|---|---|
`;
for (const a of arquivos) {
  const n = conta((l) => l.arq === a && l.status !== "pulado"), k = conta((l) => l.arq === a && l.status === "ok");
  md += `| \`tests/${a}\` | ${AREAS[a] || ""} | ${n} | ${k === n ? "✅" : "❌"} ${k}/${n} |\n`;
}
md += `\n## Por tamanho de tela\n\n| Onde | Testes | Resultado |\n|---|---|---|\n`;
for (const p of Object.keys(PROJ)) {
  const n = conta((l) => l.proj === p && l.status !== "pulado"), k = conta((l) => l.proj === p && l.status === "ok");
  if (n) md += `| ${PROJ[p]} | ${n} | ${k === n ? "✅" : "❌"} ${k}/${n} |\n`;
}

md += `\n## Todos os testes\n`;
for (const a of arquivos) {
  md += `\n### \`tests/${a}\` — ${AREAS[a] || ""}\n\n| Teste | ${["unidade", "celular", "computador", "tv"].filter((p) => linhas.some((l) => l.arq === a && l.proj === p)).map((p) => PROJ[p]).join(" | ")} |\n`;
  const projs = ["unidade", "celular", "computador", "tv"].filter((p) => linhas.some((l) => l.arq === a && l.proj === p));
  md += `|---|${projs.map(() => "---").join("|")}|\n`;
  const nomes = [...new Set(linhas.filter((l) => l.arq === a).map((l) => (l.grupo ? l.grupo + " › " : "") + l.nome))];
  for (const n of nomes) {
    const cel = projs.map((p) => {
      const l = linhas.find((x) => x.arq === a && x.proj === p && (x.grupo ? x.grupo + " › " : "") + x.nome === n);
      return !l ? "—" : l.status === "ok" ? "✅" : l.status === "pulado" ? "—" : "❌";
    });
    md += `| ${n.replace(/\|/g, "\\|")} | ${cel.join(" | ")} |\n`;
  }
}

md += readFileSync(new URL("tests/bugs-encontrados.md", raiz), "utf8");
writeFileSync(new URL("RELATORIO-DE-TESTES.md", raiz), md);
console.log(`RELATORIO-DE-TESTES.md: ${ok}/${total} passaram, ${falhou} falharam`);
