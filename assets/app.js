/* ============================================================
   STUDIO REMO GAME — app
   Ranking · Meu progresso · Área do professor · Escopo
   Com assets/config.js preenchido, os dados vêm do banco (Supabase): atletas e tempos
   reais, professor entra com o próprio PIN. Sem config — ou com ?demo na URL — roda a
   demonstração: dados fictícios, determinísticos por nome, salvos só no navegador.
   ============================================================ */
(function () {
  "use strict";

  const CFG = window.SRG_CONFIG && window.SRG_CONFIG.url ? window.SRG_CONFIG : null;
  const DEMO = !CFG || /[?&]demo\b/.test(location.search);
  document.documentElement.classList.toggle("demo", DEMO);
  // dentro do app da loja (Capacitor, pasta app/): os recursos do celular vêm dos plugins nativos
  // (compartilhar, vibrar, avisos). No navegador e no app Android (TWA), CAP fica null e nada muda.
  const CAP = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor : null;
  // o app carrega assets/capacitor.js (o copiar-site.mjs põe só na cópia do app), que traz o registerPlugin;
  // só entra o plugin que o app tem de verdade (o iPhone lista os instalados em PluginHeaders)
  const PLUG = {};
  if (CAP && CAP.registerPlugin) ["Share", "Filesystem", "Haptics", "PushNotifications"].forEach((n) => {
    if (CAP.isPluginAvailable ? CAP.isPluginAvailable(n) : true) PLUG[n] = CAP.registerPlugin(n);
  });
  document.documentElement.classList.toggle("nativo", !!CAP);

  /* ---------- utilidades ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const DIA = 864e5;
  const REDUZ = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const AGORA = new Date();
  const HOJE = new Date(AGORA); HOJE.setHours(0, 0, 0, 0);
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const r1 = (v) => Math.round(v * 10) / 10;
  function fmt(sec) {
    sec = r1(sec);
    const m = Math.floor(sec / 60), r = r1(sec - m * 60);
    return m + ":" + (r < 10 ? "0" : "") + r.toFixed(1);
  }
  // as três categorias do ranking: 500m, 1.000m e best time (BT). O best time é medido
  // por tempo, como as outras, mas não tem distância fixa — então não tem split nem watts.
  const BT = 1;
  const DISTS = [500, 1000, BT];
  const split = (t, dist) => (dist === BT ? null : fmt(t / (dist / 500)));
  const watts = (t, dist) => { if (dist === BT) return null; const p = t / dist; return Math.round(2.8 / (p * p * p)); };
  const distLbl = (d) => (d === 500 ? "500m" : d === 1000 ? "1.000m" : "Best time");
  const normal = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const dd = (n) => ("0" + n).slice(-2);
  const dataCurta = (d) => dd(d.getDate()) + "/" + dd(d.getMonth() + 1) + "/" + String(d.getFullYear()).slice(-2);
  const hora = (d) => dd(d.getHours()) + ":" + dd(d.getMinutes());
  const quando = (d) => (d >= HOJE ? "hoje " + hora(d) : dd(d.getDate()) + "/" + dd(d.getMonth() + 1) + " " + hora(d));
  const SUFIXO = /^(j[uú]nior|filho|neto|sobrinho)$/i; // "James Pereira Júnior": o Júnior não vira inicial
  const iniciais = (n) => { const p = n.replace(/^Prof\.ª?\s/, "").trim().split(/\s+/).filter((x, i) => i === 0 || !SUFIXO.test(x)); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };
  const primeiro = (n) => n.split(" ")[0];
  function parseTempo(str) {
    str = String(str).trim().replace(",", ".");
    let m = str.match(/^(\d{1,2}):([0-5]?\d(?:\.\d)?)$/);
    if (m) return r1(+m[1] * 60 + parseFloat(m[2]));
    m = str.match(/^(\d{1,3}(?:\.\d)?)$/);
    return m ? r1(parseFloat(m[1])) : null;
  }
  // PRNG com semente — o mesmo nome gera sempre o mesmo histórico
  function semente(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- ícones ---------- */
  const ICON = {
    star: '<path d="M12 2.8 14.9 9l6.6.6-5 4.4 1.5 6.5L12 17.2 6 20.5l1.5-6.5-5-4.4L9.1 9z"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 7v5h-5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    medal: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-2.6L17 22l-1.5-8"/>',
    podium: '<path d="M3 21V13h6v8M9 21V8h6v13M15 21v-6h6v6M2 21h20"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 4-5"/><circle cx="12" cy="16" r="1.4"/>',
    flame: '<path d="M12 22c4 0 7-2.7 7-7 0-3.5-2.3-6-4-8 0 2.5-1.5 4-3 4 0-3-1-6-4-9 0 4-4 7-4 13 0 4.3 3 7 8 7z"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    check: '<path d="M5 12.5 10 17 19 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    tablet: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M11 18h2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    dots: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  };
  const ic = (n, cls) => '<svg class="' + (cls || "ic") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + "</svg>";
  const BARCO = '<svg viewBox="0 0 26 12" aria-hidden="true"><path d="M1 7.2Q13 9.6 25 6.2Q13 5.4 1 7.2Z" fill="currentColor"/><path d="M8.5 1.8 14 11M12.5 1.2 17.5 10.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".75"/><circle cx="11.6" cy="4.6" r="1.7" fill="currentColor"/></svg>';

  /* ---------- configuração (o cliente edita isto) ----------
     Cada unidade tem SIGLA (para quem não distingue cor) + COR (para bater o olho). */
  // desde 03/12/2026 só Itajaí (a única sede oficial). Com uma unidade só, o site esconde o filtro e a escolha
  // de unidade; para voltar a ter mais, é só acrescentar aqui (e no banco: tabela unidades).
  const UNIDADES = [
    { nome: "Itajaí", sigla: "ITJ", cor: "var(--u-itj)", prof: "Prof. Maurício Lenzi" },
  ];
  const VARIAS_UNIDADES = UNIDADES.length > 1;
  const UMAP = {}; UNIDADES.forEach((u) => (UMAP[u.nome] = u));
  const SIGLA = {}; UNIDADES.forEach((u) => (SIGLA[u.sigla] = u.nome)); // o banco guarda a sigla
  // com uma unidade só, quem ainda estiver no banco com sigla antiga (NAV, BC…) conta como Itajaí
  const uniDe = (sig) => SIGLA[sig] || (VARIAS_UNIDADES ? sig : UNIDADES[0].nome);
  // professores que aparecem na entrada da Área do professor (no banco: só os ativos)
  let PROFS = DEMO ? UNIDADES.map((u, i) => ({ id: i, nome: u.prof, u: u.nome })) : [];
  // nome do professor em pouco espaço: primeiro nome + último sobrenome ("Jhonatan da Silva" → "Jhonatan Silva",
  // "James Renato Pereira Júnior" → "James Pereira Júnior"); os nomes da demonstração ("Prof. Fulano …") ficam como eram
  const curto = (p) => {
    const w = String(p).trim().split(/\s+/);
    if (/^Prof/.test(w[0]) || w.length <= 2) return w.slice(0, 2).join(" ");
    let k = w.length - 1;
    const suf = SUFIXO.test(w[k]) && k > 1 ? " " + w[k--] : "";
    return w[0] + " " + w[k] + suf;
  };

  // categorias por idade: de 5 em 5 anos, cada uma com a sua letra — A (15–19), B (20–24) … L (70+)
  const FAIXAS = [];
  for (let min = 15, k = 0; min <= 70; min += 5, k++) {
    const letra = String.fromCharCode(65 + k), ultima = min === 70, idade = ultima ? "70+" : min + "–" + (min + 4);
    FAIXAS.push({ id: letra, letra, idade, label: "Cat. " + letra + " · " + idade + " anos", min, max: ultima ? 120 : min + 4 });
  }
  const FMAP = {}; FAIXAS.forEach((f) => (FMAP[f.id] = f));
  const faixaDe = (a) => FAIXAS.find((f) => a.i >= f.min && a.i <= f.max) || FAIXAS[0]; // abaixo de 15 anos conta na A
  // "sem filtro": todas as idades e os dois sexos juntos (fora de FAIXAS, que são as faixas reais)
  const FAIXA_TODAS = { id: "todas", label: "Todas as idades", min: 0, max: 200 };
  FMAP.todas = FAIXA_TODAS;
  const SEXOS = { M: "Masculino", F: "Feminino", T: "Todos" };
  const SEXO_CURTO = { M: "Masc.", F: "Fem." };
  // como a categoria aparece nos títulos (ranking, recordes e telão)
  function rotuloCategoria(s, faixa, dist, uni) {
    const partes = s === "T" && faixa === "todas" ? ["Geral · todos os atletas"] : [s === "T" ? "Masculino e feminino" : SEXOS[s], FMAP[faixa].label];
    if (dist) partes.push(distLbl(dist));
    if (uni && uni !== "__all") partes.push(uni);
    return partes;
  }

  const NIVEIS = [
    { min: 0, n: "Estreante" }, { min: 400, n: "Remador" }, { min: 900, n: "Voga" },
    { min: 1600, n: "Capitão de raia" }, { min: 2500, n: "Lenda da casa" },
  ];

  /* ---------- atletas da demonstração (b = melhor tempo de 500m em segundos) ---------- */
  const ATLETAS_DEMO = [
    { n: "Lucas Boabaid", s: "M", i: 22, u: "Itajaí", b: 98.0 },
    { n: "Pedro Hoffmann", s: "M", i: 21, u: "Itajaí", b: 99.4 },
    { n: "Gabriel Sviatopolk", s: "M", i: 24, u: "Itajaí", b: 101.2 },
    { n: "Vinícius Amorim", s: "M", i: 20, u: "Itajaí", b: 103.7 },
    { n: "Murilo Fischer", s: "M", i: 23, u: "Itajaí", b: 104.9 },
    { n: "Otávio Zimmer", s: "M", i: 22, u: "Itajaí", b: 106.3 },
    { n: "Enzo Cardoso", s: "M", i: 24, u: "Itajaí", b: 108.1 },
    { n: "Bruno Tavares", s: "M", i: 21, u: "Itajaí", b: 109.8 },
    { n: "Léo Marcondes", s: "M", i: 23, u: "Itajaí", b: 111.5 },
    { n: "Thiago Bertoldi", s: "M", i: 22, u: "Itajaí", b: null }, // chegou agora: o primeiro tempo está na fila
    { n: "Eder Rodrigues", s: "M", i: 25, u: "Itajaí", b: 100.0, me: true },
    { n: "Rafael Meurer", s: "M", i: 27, u: "Itajaí", b: 97.6 },
    { n: "Diego Sansão", s: "M", i: 29, u: "Itajaí", b: 99.1 },
    { n: "André Baumgarten", s: "M", i: 26, u: "Itajaí", b: 102.8 },
    { n: "Fábio Lentz", s: "M", i: 28, u: "Itajaí", b: 105.4 },
    { n: "Henrique Volz", s: "M", i: 27, u: "Itajaí", b: 107.9 },
    { n: "Marcelo Deschamps", s: "M", i: 34, u: "Itajaí", b: 99.8 },
    { n: "Rodrigo Kremer", s: "M", i: 37, u: "Itajaí", b: 103.2 },
    { n: "Sandro Bianchini", s: "M", i: 31, u: "Itajaí", b: 106.9 },
    { n: "Tiago Abreu", s: "M", i: 35, u: "Itajaí", b: 108.6 },
    { n: "Paulo Nienkötter", s: "M", i: 38, u: "Itajaí", b: 110.4 },
    { n: "Alexandre Poffo", s: "M", i: 44, u: "Itajaí", b: 104.6 },
    { n: "Cláudio Wippel", s: "M", i: 47, u: "Itajaí", b: 109.3 },
    { n: "Gilmar Réus", s: "M", i: 41, u: "Itajaí", b: 112.0 },
    { n: "Osmar Delfes", s: "M", i: 46, u: "Itajaí", b: 115.7 },
    { n: "Jorge Tzachel", s: "M", i: 53, u: "Itajaí", b: 112.7 },
    { n: "Nelson Fronza", s: "M", i: 58, u: "Itajaí", b: 118.4 },
    { n: "Ivo Bittencourt", s: "M", i: 61, u: "Itajaí", b: 124.1 },
    { n: "Marina Kuhnen", s: "F", i: 23, u: "Itajaí", b: 112.4 },
    { n: "Isabela Recife", s: "F", i: 21, u: "Itajaí", b: 114.8 },
    { n: "Camila Boabaid", s: "F", i: 24, u: "Itajaí", b: 116.1 },
    { n: "Larissa Steil", s: "F", i: 20, u: "Itajaí", b: 119.5 },
    { n: "Bruna Cavalcanti", s: "F", i: 22, u: "Itajaí", b: 121.0 },
    { n: "Manuela Petry", s: "F", i: 24, u: "Itajaí", b: 123.4 },
    { n: "Sofia Menegotto", s: "F", i: 21, u: "Itajaí", b: 125.9 },
    { n: "Juliana Mafra", s: "F", i: 26, u: "Itajaí", b: 113.9 },
    { n: "Ana Beatriz Klein", s: "F", i: 28, u: "Itajaí", b: 117.2 },
    { n: "Letícia Bornhausen", s: "F", i: 27, u: "Itajaí", b: 120.8 },
    { n: "Patrícia Sell", s: "F", i: 33, u: "Itajaí", b: 115.6 },
    { n: "Renata Voigt", s: "F", i: 36, u: "Itajaí", b: 120.3 },
    { n: "Cristiane Hulse", s: "F", i: 31, u: "Itajaí", b: 122.7 },
    { n: "Silvana Duarte", s: "F", i: 42, u: "Itajaí", b: 123.8 },
    { n: "Márcia Feldmann", s: "F", i: 45, u: "Itajaí", b: 127.5 },
    { n: "Vera Lúcia Amaral", s: "F", i: 55, u: "Itajaí", b: 131.2 },
    { n: "Kauã Schmitt", s: "M", i: 17, u: "Itajaí", b: 104.5 },
    { n: "Arthur Wolff", s: "M", i: 16, u: "Itajaí", b: 108.2 },
    { n: "Davi Moretti", s: "M", i: 19, u: "Itajaí", b: 101.9 },
    { n: "Helena Zanatta", s: "F", i: 18, u: "Itajaí", b: 117.8 },
    { n: "Lara Probst", s: "F", i: 16, u: "Itajaí", b: 121.6 },
    { n: "Fernanda Coelho", s: "F", i: 38, u: "Itajaí", b: 119.2 },
    { n: "Daniela Rauen", s: "F", i: 43, u: "Itajaí", b: 124.0 },
    { n: "Adriana Pamplona", s: "F", i: 47, u: "Itajaí", b: 125.1 },
    { n: "Ricardo Hermes", s: "M", i: 52, u: "Itajaí", b: 114.9 },
    { n: "Rosana Tomelin", s: "F", i: 51, u: "Itajaí", b: 129.0 },
    { n: "Luiz Carlos Neves", s: "M", i: 57, u: "Itajaí", b: 116.2 },
    { n: "Valdir Schroeder", s: "M", i: 63, u: "Itajaí", b: 121.3 },
    { n: "Lourdes Bauer", s: "F", i: 62, u: "Itajaí", b: 136.4 },
    { n: "Edson Krieger", s: "M", i: 67, u: "Itajaí", b: 126.8 },
    { n: "Teresinha Moser", s: "F", i: 66, u: "Itajaí", b: 140.2 },
    { n: "Arno Pfiffer", s: "M", i: 72, u: "Itajaí", b: 131.5 },
    { n: "Hélio Buss", s: "M", i: 75, u: "Itajaí", b: 135.9 },
    { n: "Irene Koch", s: "F", i: 71, u: "Itajaí", b: 146.3 },
  ];
  // no modo real a lista começa vazia e é preenchida pelo banco (carregarDados)
  const ATLETAS = DEMO ? ATLETAS_DEMO : [];
  const AMAP = {};
  // "você": na demo é o Eder; no modo real, o atleta que a pessoa marcou como "Sou eu" neste aparelho
  let EU = ATLETAS.find((a) => a.me) || null;

  /* ---------- histórico simulado ----------
     A academia roda dia de teste uma vez por mês. Cada atleta tem de 5 a 12 meses
     de testes, melhorando aos poucos até o melhor tempo (b). O 1.000m deriva do 500m
     com um fator de resistência; o best time usa uma escala própria (dados de exemplo). */
  const base = (b, dist) => (dist === 500 ? b : dist === 1000 ? b * 2 * 1.055 : b * 0.93);
  const ME500 = [106.2, 105.4, 104.1, 104.6, 102.3, 101.4, 100.0];
  const SEED = [];
  let seq = 0;
  ATLETAS.forEach((a) => {
    a.id = slug(a.n); AMAP[a.id] = a;
    if (a.b == null) return;
    const r = semente(a.n);
    const meses = a.me ? ME500.length : 5 + Math.floor(r() * 8);
    const g = 0.035 + r() * 0.055;
    const cal = { 500: [], 1000: [], [BT]: [] };
    for (let k = meses - 1; k >= 0; k--) {
      const vai = a.me || k === meses - 1 || r() < (k === 0 ? 0.78 : 0.82);
      if (!vai) continue;
      const d = new Date(HOJE.getTime() - (k * 30 + 1 + Math.floor(r() * 19)) * DIA);
      d.setHours(7 + Math.floor(r() * 11), Math.floor(r() * 60));
      cal[500].push(d);
      if (r() < 0.42) cal[1000].push(new Date(d.getTime() + 40 * 6e4));
      if (r() < 0.45) cal[BT].push(new Date(d.getTime() + 75 * 6e4));
    }
    [1000, BT].forEach((dist) => {
      if (cal[dist].length) return;
      const src = cal[500][Math.floor(r() * cal[500].length)];
      cal[dist].push(new Date(src.getTime() + (dist === 1000 ? 40 : 75) * 6e4));
    });
    DISTS.forEach((dist) => {
      const ds = cal[dist].sort((x, y) => x - y), n = ds.length, bt = base(a.b, dist);
      let vals;
      if (a.me && dist === 500) vals = ME500.slice();
      else {
        vals = ds.map((_, i) => { const p = n > 1 ? i / (n - 1) : 1; return bt * (1 + g * Math.pow(1 - p, 1.25)) + (r() - 0.5) * bt * 0.01; });
        const bi = n > 2 && r() < 0.35 ? n - 2 : n - 1;
        vals = vals.map((v, i) => (i === bi ? bt : Math.max(v, bt + 0.3 + r() * 0.9)));
      }
      ds.forEach((d, i) => SEED.push({ id: "s" + ++seq, a: a.id, dist, t: r1(vals[i]), d, prof: UMAP[a.u].prof, via: "Tablet · " + a.u }));
    });
  });

  /* ---------- estado salvo no navegador (lançamentos do professor) ---------- */
  const CHAVE = "srg-demo-v1";
  function estadoInicial() {
    const ago = (min) => new Date(AGORA.getTime() - min * 6e4).toISOString();
    // o tempo do Thiago derruba o recorde de 1.000m (3:26.8) — o momento do confete na demo
    return {
      v: 2, n: 0, log: [],
      added: [
        { id: "p1", a: "marina-kuhnen", dist: 500, t: 113.0, d: ago(24), via: "Tablet · Itajaí", status: "pendente" },
        { id: "p2", a: "thiago-bertoldi", dist: 1000, t: 204.6, d: ago(57), via: "Tablet · Itajaí", status: "pendente" },
        { id: "p3", a: "larissa-steil", dist: 1000, t: 249.6, d: ago(101), via: "Tablet · Itajaí", status: "pendente" },
      ],
    };
  }
  function carregar() {
    try { const s = JSON.parse(localStorage.getItem(CHAVE)); return s && s.v === 2 ? s : null; } catch (e) { return null; }
  }
  let state = DEMO ? carregar() || estadoInicial() : { v: 2, n: 0, log: [], added: [] };
  let _testes = null;
  function mudou() { _testes = null; if (DEMO) try { localStorage.setItem(CHAVE, JSON.stringify(state)); } catch (e) {} }

  /* ---------- banco (Supabase) ----------
     O site só chama funções (rpc). Ler é público; gravar exige a sessão aberta com o PIN. */
  async function rpc(fn, args) {
    const r = await fetch(CFG.url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      // chave nova (sb_publishable_…) vai só no apikey; a antiga (anon, JWT) vai também no Authorization
      headers: Object.assign({ apikey: CFG.chave, "Content-Type": "application/json" }, /^eyJ/.test(CFG.chave) ? { Authorization: "Bearer " + CFG.chave } : {}),
      body: JSON.stringify(args || {}),
    });
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) { const e = new Error((j && j.message) || "falha " + r.status); e.codigo = (j && j.message) || ""; throw e; }
    return j;
  }
  const CHAVE_DADOS = "srg-dados-v1", CHAVE_EU = "srg-eu";
  let dadosTxt = "";
  function aplicarDados(d) {
    ATLETAS.length = 0;
    Object.keys(AMAP).forEach((k) => delete AMAP[k]);
    (d.atletas || []).forEach((x) => { const a = { id: x.id, n: x.n, s: x.s, i: x.i, u: uniDe(x.u) }; if (UMAP[a.u]) { ATLETAS.push(a); AMAP[a.id] = a; } });
    SEED.length = 0;
    (d.tempos || []).forEach((t) => { if (AMAP[t.a]) SEED.push({ id: "b" + t.id, bid: t.id, a: t.a, dist: t.dist, t: +t.t, d: new Date(t.d), prof: t.prof, via: "" }); });
    PROFS = (d.professores || []).map((p) => ({ id: p.id, nome: p.nome, u: uniDe(p.u) })).filter((p) => UMAP[p.u])
      .sort((x, y) => UNIDADES.indexOf(UMAP[x.u]) - UNIDADES.indexOf(UMAP[y.u]) || x.nome.localeCompare(y.nome, "pt-BR"));
    let eu = null;
    try { eu = localStorage.getItem(CHAVE_EU); } catch (e) {}
    EU = (eu && AMAP[eu]) || null;
    ATLETAS.forEach((a) => (a.me = a === EU));
    _testes = null;
  }
  // devolve true se algo mudou desde a última leitura
  async function carregarDados() {
    const d = await rpc("dados_publicos");
    const txt = JSON.stringify(d);
    if (txt === dadosTxt) return false;
    dadosTxt = txt;
    aplicarDados(d);
    try { localStorage.setItem(CHAVE_DADOS, txt); } catch (e) {}
    return true;
  }
  // sem internet, abre com a última cópia que este aparelho viu
  function dadosGuardados() {
    try { const txt = localStorage.getItem(CHAVE_DADOS); if (txt) { dadosTxt = txt; aplicarDados(JSON.parse(txt)); return true; } } catch (e) {}
    return false;
  }
  function marcarEu(id) {
    try { id ? localStorage.setItem(CHAVE_EU, id) : localStorage.removeItem(CHAVE_EU); } catch (e) {}
    EU = (id && AMAP[id]) || null;
    ATLETAS.forEach((a) => (a.me = a === EU));
  }

  function testes() {
    if (_testes) return _testes;
    const extra = state.added.filter((x) => x.status === "validado")
      .map((x) => ({ id: x.id, a: x.a, dist: x.dist, t: x.t, d: new Date(x.d), prof: x.by, via: x.via }));
    return (_testes = SEED.concat(extra));
  }

  /* ---------- consultas ---------- */
  function classificar(o) {
    const fx = FMAP[o.faixa], best = {};
    testes().forEach((t) => {
      if (t.dist !== o.dist || t.id === o.excluir) return;
      const a = AMAP[t.a];
      if ((o.s !== "T" && a.s !== o.s) || a.i < fx.min || a.i > fx.max) return;
      const c = best[t.a];
      if (!c || t.t < c.t || (t.t === c.t && t.d < c.d)) best[t.a] = t;
    });
    return Object.keys(best).map((id) => {
      const t = best[id];
      return { a: AMAP[id], t: t.t, d: t.d, sp: split(t.t, o.dist), w: watts(t.t, o.dist) };
    }).sort((x, y) => x.t - y.t || x.d - y.d);
  }

  // o que acontece se esse tempo entrar agora?
  function avaliar(aId, dist, t, excluir) {
    const a = AMAP[aId], fx = faixaDe(a);
    const cat = classificar({ s: a.s, faixa: fx.id, dist, excluir });
    const rec = cat[0] || null;
    const meus = testes().filter((x) => x.a === aId && x.dist === dist && x.id !== excluir);
    const pb = meus.length ? Math.min.apply(null, meus.map((x) => x.t)) : null;
    const outros = cat.filter((r) => r.a.id !== aId);
    const melhorQue = pb == null || t < pb;
    const minhaMarca = melhorQue ? t : pb;
    return {
      a, fx, dist, t, pb,
      recorde: !rec || t < rec.t,
      destronado: rec && rec.a.id !== aId && t < rec.t ? rec : null,
      pr: melhorQue && pb != null,
      primeira: pb == null,
      pos: outros.filter((r) => r.t <= minhaMarca).length + 1,
      total: outros.length + 1,
    };
  }

  // evolução sem recorte de período (pedido do cliente): do primeiro teste até o melhor tempo,
  // só de quem está no filtro da tela (sexo, idade e unidade)
  function evolucaoTotal(dist) {
    const por = {}, fx = FMAP[F.faixa];
    testes().forEach((t) => {
      if (t.dist !== dist) return;
      const a = AMAP[t.a];
      if ((F.s !== "T" && a.s !== F.s) || a.i < fx.min || a.i > fx.max || (F.uni !== "__all" && a.u !== F.uni)) return;
      const o = por[t.a] || (por[t.a] = { d0: Infinity, primeiro: 0, melhor: Infinity });
      if (t.d < o.d0) { o.d0 = t.d; o.primeiro = t.t; }
      o.melhor = Math.min(o.melhor, t.t);
    });
    return Object.keys(por)
      .map((id) => ({ a: AMAP[id], d: por[id].primeiro - por[id].melhor, t: por[id].melhor }))
      .filter((x) => isFinite(x.d) && x.d > 0.05)
      .sort((x, y) => y.d - x.d).slice(0, 5);
  }

  /* ---------- peças de interface ---------- */
  const selo = (nome) => { const u = UMAP[nome]; return '<span class="usel" style="--u:' + u.cor + '"><span class="usel__key">' + u.sigla + '</span><span class="usel__n">' + esc(u.nome) + "</span></span>"; };
  const linkAtleta = (a, txt) => '<a class="alink" href="#/progresso/' + a.id + '">' + esc(txt || a.n) + "</a>";
  const rankLink = (s, faixa, dist, txt) => '<a href="#/ranking" data-rank="' + s + "|" + faixa + "|" + dist + '">' + txt + "</a>";

  const FORMATOS = {
    tempo: (v) => fmt(v),
    int: (v) => Math.round(v).toLocaleString("pt-BR"),
    menos: (v) => "−" + v.toFixed(1) + "s",
    pos: (v) => Math.round(v) + "º",
  };
  function contar(root) {
    $$("[data-count]", root).forEach((el) => {
      const alvo = parseFloat(el.dataset.count), f = FORMATOS[el.dataset.fmt || "int"];
      if (REDUZ || !isFinite(alvo)) { el.textContent = f(alvo); return; }
      // tempo conta de cima pra baixo, como um cronômetro chegando
      const de = el.dataset.fmt === "tempo" ? alvo * 1.18 : el.dataset.fmt === "pos" ? Math.max(alvo + 6, 10) : 0;
      const t0 = performance.now(), dur = 1100;
      (function passo(now) {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = f(de + (alvo - de) * e);
        if (p < 1) requestAnimationFrame(passo);
      })(t0);
    });
  }

  function toast(html, tipo) {
    const box = $("#toasts"), el = document.createElement("div");
    el.className = "toast" + (tipo === "rec" ? " toast--rec" : "");
    el.innerHTML = '<span class="toast__ico">' + ic(tipo === "rec" ? "trophy" : tipo === "pr" ? "trend" : tipo === "info" ? "reset" : "check") + "</span><div>" + html + "</div>";
    box.appendChild(el);
    const sai = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 380); };
    setTimeout(sai, tipo === "rec" ? 7500 : 4500);
    el.addEventListener("click", (e) => { if (!e.target.closest("a")) sai(); });
  }

  /* ---------- card de recorde para compartilhar ----------
     Uma imagem no formato do story (1080×1920), no padrão das peças do cliente: fundo preto,
     moldura verde, GAME rachado, nome, tempo e assinatura Studio Remo. Abre numa prévia com
     "Compartilhar" (WhatsApp, Instagram… pelo próprio celular) e "Baixar imagem". */
  const COR_UNI = { "var(--u-itj)": "#32D94B" };
  const MARCA_REMADOR = [["M2 17h7M1 24h5M3 31h6", 2.1, 0.5], ["M25 31.5 L50 23.6", 2.6], ["M8 41 Q32 45.5 58 37", 3.1],
    ["M26 35 L35 34 L42 37", 3.6], ["M26 35 L21 25", 4.4], ["M21 25 L33 29", 3.1]];
  function remador(ctx, x, y, k, cor) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = ctx.fillStyle = cor; ctx.lineCap = ctx.lineJoin = "round";
    MARCA_REMADOR.forEach(([d, w, op]) => { ctx.globalAlpha = op || 1; ctx.lineWidth = w; ctx.stroke(new Path2D(d)); });
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.ellipse(51.6, 23.1, 5, 3, -17.5 * Math.PI / 180, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(19, 19.6, 4.3, 0, 7); ctx.fill();
    ctx.restore();
  }
  // a textura rachada do GAME vem do logo já desenhado na página (só as placas, sem o texto)
  function texturaGame() {
    const fonte = $('svg[data-logo="game"]');
    if (!fonte) return Promise.resolve(null);
    if (!fonte.innerHTML && window.SRGLogo) SRGLogo.desenhar(fonte);
    const svg = fonte.cloneNode(true), vb = svg.getAttribute("viewBox").split(" ").map(Number);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", vb[2] * 4); svg.setAttribute("height", vb[3] * 4);
    svg.querySelectorAll("[clip-path]").forEach((g) => g.removeAttribute("clip-path"));
    svg.querySelectorAll('g[filter*="sombra"]').forEach((g) => g.remove());
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
    return new Promise((ok) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => ok(null); img.src = url; });
  }
  // GAME: a letra Anton (alargada como no logo) recorta a textura rachada
  function gameRachado(ctx, tex, cx, topo, largura) {
    const m = document.createElement("canvas").getContext("2d");
    m.font = "400px Anton";
    const mm = m.measureText("GAME"), larg = (mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight) * 1.28, alto = mm.actualBoundingBoxAscent;
    const k = largura / larg, off = document.createElement("canvas"), o = off.getContext("2d");
    off.width = Math.ceil(largura); off.height = Math.ceil(alto * k);
    o.save(); o.scale(1.28 * k, k); o.font = "400px Anton"; o.fillStyle = "#3CC24A"; o.fillText("GAME", mm.actualBoundingBoxLeft, alto); o.restore();
    if (tex) { o.globalCompositeOperation = "source-in"; o.drawImage(tex, 0, 0, off.width, off.height); }
    ctx.save(); ctx.shadowColor = "rgba(0,252,39,.35)"; ctx.shadowBlur = 50;
    ctx.drawImage(off, cx - largura / 2, topo); ctx.restore();
    return off.height;
  }
  // texto centralizado que encolhe até caber na largura
  function caber(ctx, txt, x, y, max, fonte, tam) {
    let t = tam;
    do { ctx.font = fonte.replace("§", t); t -= 4; } while (ctx.measureText(txt).width > max && t > 20);
    ctx.fillText(txt, x, y);
  }
  async function desenharCartao(o) {
    await Promise.all(["400 100px Anton", "400 100px 'Bebas Neue'", "600 100px 'IBM Plex Mono'", "500 100px 'IBM Plex Mono'",
      "400 100px 'IBM Plex Sans'", "600 100px 'IBM Plex Sans'", "400 100px 'Kaushan Script'"].map((f) => document.fonts.load(f).catch(() => {})));
    const tex = await texturaGame();
    const W = 1080, H = 1920, cv = document.createElement("canvas"), c = cv.getContext("2d");
    cv.width = W; cv.height = H;
    const VERDE = "#00FC27", MOLD = "#32D94B", uCor = COR_UNI[UMAP[o.a.u].cor] || MOLD, casa = o.tipo === "casa";
    // fundo: preto, brilho verde em cima e as raias de fundo do site
    c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, 520, 40, W / 2, 520, 900);
    g.addColorStop(0, "rgba(0,252,39,.20)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(50,217,75,.07)"; c.lineWidth = 2;
    for (let y = 120; y < H - 100; y += 72) { c.beginPath(); c.moveTo(80, y); c.lineTo(W - 80, y); c.stroke(); }
    // moldura verde com brilho
    c.save(); c.shadowColor = MOLD; c.shadowBlur = 40; c.strokeStyle = MOLD; c.lineWidth = 5;
    c.beginPath(); c.roundRect(54, 54, W - 108, H - 108, 46); c.stroke(); c.restore();
    c.textAlign = "center"; c.textBaseline = "alphabetic";
    // topo: marca
    remador(c, 300, 128, 2, VERDE);
    c.fillStyle = VERDE; c.font = "400 74px Anton"; c.textAlign = "left"; c.fillText("STUDIO REMO", 446, 205);
    c.font = "500 26px 'IBM Plex Mono'"; c.fillText("REMO INDOOR · SC", 450, 246);
    c.textAlign = "center";
    // selo do tipo de recorde
    const selo = casa ? "RECORDE DA CASA" : "RECORDE PESSOAL";
    c.font = "400 58px 'Bebas Neue'";
    const sl = c.measureText(selo).width + 120;
    c.fillStyle = casa ? "#fff" : VERDE; c.beginPath(); c.roundRect(W / 2 - sl / 2, 340, sl, 86, 43); c.fill();
    c.fillStyle = "#000"; c.fillText(selo, W / 2, 404);
    // GAME rachado
    const gAlto = gameRachado(c, tex, W / 2, 486, 780);
    // nome
    let y = 486 + gAlto + 190;
    c.fillStyle = "#fff"; caber(c, o.a.n.toUpperCase(), W / 2, y, 880, "400 §px 'Bebas Neue'", 150);
    // unidade
    const uTxt = UMAP[o.a.u].sigla + "  ·  " + o.a.u;
    c.font = "500 34px 'IBM Plex Mono'";
    const ul = c.measureText(uTxt).width + 70;
    y += 70;
    c.strokeStyle = uCor; c.lineWidth = 3; c.fillStyle = "rgba(255,255,255,.04)";
    c.beginPath(); c.roundRect(W / 2 - ul / 2, y, ul, 66, 33); c.fill(); c.stroke();
    c.fillStyle = uCor; c.fillText(uTxt, W / 2, y + 45);
    // tempo
    y += 330;
    c.save(); c.shadowColor = casa ? "rgba(255,255,255,.55)" : "rgba(0,252,39,.6)"; c.shadowBlur = 60;
    c.fillStyle = casa ? "#fff" : VERDE; c.font = "600 250px 'IBM Plex Mono'"; c.fillText(fmt(o.t), W / 2, y); c.restore();
    // categoria e destaque
    y += 92;
    c.fillStyle = "#B9CBBD"; caber(c, o.cat, W / 2, y, 900, "400 §px 'IBM Plex Sans'", 42);
    y += 84;
    c.fillStyle = VERDE; caber(c, o.destaque, W / 2, y, 900, "600 §px 'IBM Plex Sans'", 46);
    // a raia: o barco cruzando a linha de chegada
    y += 120;
    c.strokeStyle = "rgba(50,217,75,.35)"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(150, y); c.lineTo(W - 150, y); c.stroke();
    c.setLineDash([12, 10]); c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(W - 220, y - 60); c.lineTo(W - 220, y + 60); c.stroke(); c.setLineDash([]);
    const lg = c.createLinearGradient(150, 0, W - 200, 0); lg.addColorStop(0, "rgba(0,252,39,0)"); lg.addColorStop(1, VERDE);
    c.strokeStyle = lg; c.lineWidth = 8; c.beginPath(); c.moveTo(150, y); c.lineTo(W - 250, y); c.stroke();
    c.save(); c.translate(W - 300, y - 30); c.scale(4.2, 4.2); c.fillStyle = VERDE; c.strokeStyle = VERDE;
    c.fill(new Path2D("M1 7.2Q13 9.6 25 6.2Q13 5.4 1 7.2Z")); c.lineWidth = 1.3; c.lineCap = "round";
    c.globalAlpha = .75; c.stroke(new Path2D("M8.5 1.8 14 11M12.5 1.2 17.5 10.4")); c.globalAlpha = 1;
    c.beginPath(); c.arc(11.6, 4.6, 1.7, 0, 7); c.fill(); c.restore();
    // data e quem validou
    y += 120;
    c.fillStyle = "#7E9584"; c.font = "500 30px 'IBM Plex Mono'";
    c.fillText(dataCurta(o.d) + (o.prof ? "  ·  validado por " + curto(o.prof) : ""), W / 2, y);
    // assinatura Studio Remo pousada na moldura, canto de baixo
    c.font = "400 62px 'Kaushan Script'";
    const aw = c.measureText("Studio Remo").width;
    c.fillStyle = "#000"; c.fillRect(W - 140 - aw - 20, H - 54 - 40, aw + 40, 80);
    remador(c, W - 140 - aw / 2 - 44, H - 54 - 120, 1.4, VERDE);
    c.fillStyle = VERDE; c.fillText("Studio Remo", W - 140 - aw / 2, H - 54 + 20);
    return new Promise((ok) => cv.toBlob(ok, "image/png"));
  }

  // dados do card a partir de um tempo validado (data e professor vêm do próprio teste)
  function cartaoDeTempo(aId, dist, t, extra) {
    const a = AMAP[aId], x = testes().find((y) => y.a === aId && y.dist === dist && y.t === t) || {};
    return Object.assign({ a, t, dist, d: x.d || new Date(), prof: x.prof || "" }, extra);
  }
  let cartaoUrl = null;
  async function abrirCartao(o) {
    const box = $("#cartao");
    box.hidden = false; box.classList.add("is-carregando");
    requestAnimationFrame(() => box.classList.add("is-in"));
    const blob = await desenharCartao(o);
    if (cartaoUrl) URL.revokeObjectURL(cartaoUrl);
    cartaoUrl = URL.createObjectURL(blob);
    const nome = "recorde-" + normal(o.a.n).replace(/\s+/g, "-") + "-" + distLbl(o.dist).replace(/\W+/g, "") + ".png";
    const arq = new File([blob], nome, { type: "image/png" });
    $("#cartao-img").src = cartaoUrl;
    $("#cartao-baixar").href = cartaoUrl; $("#cartao-baixar").download = nome;
    const texto = (o.tipo === "casa" ? "Recorde da casa" : "Recorde pessoal") + " no Studio Remo Game: " + o.a.n + " · " + fmt(o.t) + " no " + distLbl(o.dist) + " 🚣";
    if (CAP && PLUG.Share && PLUG.Filesystem) {
      // no app: o "baixar" do navegador não existe; a folha de compartilhar do celular já tem "Salvar imagem"
      $("#cartao-baixar").hidden = true;
      $("#cartao-enviar").hidden = false;
      $("#cartao-enviar").onclick = () => compartilharNativo(blob, nome, texto);
    } else {
      const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [arq] }));
      $("#cartao-enviar").hidden = !podeCompartilhar;
      $("#cartao-enviar").onclick = () => navigator.share({ files: [arq], title: "Studio Remo Game", text: texto }).catch(() => {});
    }
    box.classList.remove("is-carregando");
  }
  // app: grava a imagem na pasta temporária do app e abre a folha de compartilhar nativa (Instagram, WhatsApp, Fotos…)
  async function compartilharNativo(blob, nome, texto) {
    try {
      const base64 = await new Promise((ok, falha) => {
        const fr = new FileReader();
        fr.onload = () => ok(String(fr.result).split(",")[1]);
        fr.onerror = falha;
        fr.readAsDataURL(blob);
      });
      const { uri } = await PLUG.Filesystem.writeFile({ path: nome, data: base64, directory: "CACHE" });
      await PLUG.Share.share({ title: "Studio Remo Game", text: texto, files: [uri], dialogTitle: "Compartilhar o card" });
    } catch (e) {
      // fechar a folha sem escolher nada também cai aqui: só avisa se foi erro de verdade
      if (!/cancel/i.test((e && e.message) || "")) toast("<b>Não deu para compartilhar.</b> Tente de novo.", "info");
    }
  }
  function fecharCartao() {
    const box = $("#cartao");
    box.classList.remove("is-in");
    setTimeout(() => { box.hidden = true; }, REDUZ ? 0 : 300);
  }

  /* ---------- confete (só quando um recorde cai) ---------- */
  const cv = $("#confetti"), cx = cv.getContext("2d");
  let pecas = [], raf = 0;
  function confete() {
    // no celular (Android) o aparelho vibra junto; no iPhone o navegador não deixa
    // (só depois de um toque de verdade na página; antes disso o navegador bloqueia e reclama no console)
    // no app (iPhone e Android) a vibração vem do plugin nativo, que funciona nos dois
    if (CAP && PLUG.Haptics) PLUG.Haptics.notification({ type: "SUCCESS" }).catch(() => {});
    else try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([70, 50, 140]); } catch (e) {}
    if (REDUZ) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cores = ["#00FC27", "#32D94B", "#FFFFFF", "#7CFF95", "#C8FF7A"]; // verdes da marca e branco
    // dois canhões nos cantos de baixo, atirando para o centro
    [[0.06, 1], [0.94, -1]].forEach(([fx, lado]) => {
      for (let i = 0; i < 80; i++) {
        const ang = (58 + Math.random() * 28) * (Math.PI / 180), v = 13 + Math.random() * 12;
        pecas.push({
          x: W * fx, y: H + 10, vx: Math.cos(ang) * v * lado, vy: -Math.sin(ang) * v,
          w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.35,
          c: cores[(Math.random() * cores.length) | 0], vida: 0, max: 150 + Math.random() * 80,
        });
      }
    });
    if (!raf) raf = requestAnimationFrame(quadro);
  }
  function quadro() {
    const W = innerWidth, H = innerHeight;
    cx.clearRect(0, 0, W, H);
    pecas.forEach((p) => {
      p.vida++; p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.32; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save(); cx.globalAlpha = Math.max(0, 1 - p.vida / p.max);
      cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.vida * 0.2)) + 1);
      cx.restore();
    });
    pecas = pecas.filter((p) => p.vida < p.max && p.y < H + 60);
    if (pecas.length) raf = requestAnimationFrame(quadro);
    else { raf = 0; cx.clearRect(0, 0, W, H); }
  }

  /* ============================================================ RANKING */
  // oficial abre no Geral (todos os atletas); a demonstração mantém o recorte com dados fictícios
  const F = DEMO ? { s: "M", faixa: "B", dist: 500, uni: "__all" } : { s: "T", faixa: "todas", dist: 500, uni: "__all" };
  const TOP = 5;
  // no celular o ranking é uma lista única e simples (sem pódio, barras e tabela)
  const CELULAR = matchMedia("(max-width: 640px)");

  // lista simples do celular — recebe [{ r, pos }] (a posição vem da classificação inteira)
  function listaSimples(itens, categoria, lider) {
    // filtrando por unidade, a lista acende na cor dela
    const uni = F.uni === "__all" ? null : UMAP[F.uni];
    return '<ol class="rlist' + (uni ? " rlist--uni" : "") + '"' + (uni ? ' style="--u:' + uni.cor + '"' : "") + ">" + itens.map(({ r, pos }, k) => {
      const gap = r.t - lider, ehRec = pos === 1 && r === categoria[0];
      // destaque de recorde (branco) só para quem tem o recorde da categoria; líder de um recorte por unidade fica neutro
      return '<li><a class="rrow' + (ehRec ? " rrow--lead" : "") + (r.a.me ? " rrow--me" : "") + '" href="#/progresso/' + r.a.id + '" style="--u:' + UMAP[r.a.u].cor + ";--i:" + Math.min(k, 12) + '">' +
        '<span class="rrow__pos">' + pos + "</span>" +
        '<span class="rrow__who"><b>' + esc(r.a.n) + (r.a.me ? " <em>você</em>" : "") + "</b>" +
        "<small><i></i>" + esc(r.a.u) + (F.s === "T" ? " · " + SEXO_CURTO[r.a.s] : "") + " · Cat. " + faixaDe(r.a).letra + (gap > 0 ? " · +" + gap.toFixed(1) + "s" : "") + "</small></span>" +
        '<span class="rrow__t"><b>' + fmt(r.t) + "</b>" + (ehRec ? "<small>Recorde</small>" : pos === 1 ? '<small class="is-lider">Líder</small>' : "") + "</span></a></li>";
    }).join("") + "</ol>";
  }

  // pódio do celular: 2º · 1º · 3º em degraus, com as iniciais na cor da unidade
  function podioCelular(lista, categoria) {
    const lider = lista[0].t;
    const degrau = (r, i) => {
      const ehRec = i === 0 && r === categoria[0], nome = r.a.n.split(" ");
      return '<a class="pod pod--' + (i + 1) + (r.a.me ? " pod--me" : "") + '" href="#/progresso/' + r.a.id + '" style="--u:' + UMAP[r.a.u].cor + ";--i:" + i + '">' +
        '<span class="pod__av">' + iniciais(r.a.n) + (i === 0 ? '<span class="pod__coroa" aria-hidden="true">' + ic("crown") + "</span>" : "") + "</span>" +
        '<span class="pod__nome"><b>' + esc(nome[0]) + "</b>" + esc(nome.slice(1).join(" ")) + "</span>" +
        '<span class="pod__t">' + fmt(r.t) + "</span>" +
        // "você" entra no lugar da sigla (o anel tracejado já marca), para caber no degrau estreito
        '<span class="pod__info">' + (r.a.me ? '<em class="is-me">Você</em>' : UMAP[r.a.u].sigla) + (F.s === "T" ? " · " + SEXO_CURTO[r.a.s] : "") +
        (i === 0 ? (ehRec ? ' · <em class="is-rec">Recorde</em>' : " · Líder") : " · +" + (r.t - lider).toFixed(1) + "s") +
        "</span>" +
        '<span class="pod__bloco"><span>' + (i + 1) + "</span></span></a>";
    };
    return '<div class="podio" role="list" aria-label="Pódio">' + [1, 0, 2].map((i) => degrau(lista[i], i)).join("") + "</div>";
  }
  // "Você" (celular): posição nesse filtro e quanto falta; fora do filtro, um atalho para a sua categoria
  let voceAntes = "";
  function renderVoce(lista) {
    const el = $("#voce");
    if (!CELULAR.matches || !EU) { el.hidden = true; return; }
    const i = lista.findIndex((r) => r.a.id === EU.id), fx = faixaDe(EU);
    let html;
    if (i < 0) {
      el.dataset.minha = "1";
      html = '<span class="voce__txt"><small>Você · ' + esc(fx.label.replace(" anos", "")) + "</small><b>Fora deste filtro</b>" +
        "<span>Toque para ver a sua categoria</span></span>";
    } else {
      delete el.dataset.minha;
      const eu = lista[i], prox = i === 0 ? lista[1] : lista[i - 1];
      const falta = !prox ? "Sozinho na categoria" : i === 0
        ? esc(primeiro(prox.a.n)) + " vem a <b>" + (prox.t - eu.t).toFixed(1) + "s</b>"
        : "Faltam <b>" + (eu.t - prox.t).toFixed(1) + "s</b> para passar " + esc(primeiro(prox.a.n));
      html = '<span class="voce__txt"><small>Você · ' + distLbl(F.dist) + " · " + fmt(eu.t) + "</small>" +
        "<b>" + (i + 1) + "º <em>de " + lista.length + "</em></b><span>" + falta + "</span></span>";
      el.classList.toggle("voce--lider", i === 0);
    }
    el.innerHTML = '<span class="voce__av" style="--u:' + UMAP[EU.u].cor + '">' + iniciais(EU.n) + "</span>" + html +
      '<span class="voce__seta" aria-hidden="true">' + ic("arrow") + "</span>";
    el.setAttribute("aria-label", el.textContent);
    el.hidden = false;
    // mudou a posição (outro filtro): o card dá um pulinho
    if (voceAntes && voceAntes !== html && !REDUZ) { el.classList.remove("is-pop"); void el.offsetWidth; el.classList.add("is-pop"); }
    voceAntes = html;
  }

  // no celular o pódio aparece quando há pelo menos 3 atletas; a lista começa no 4º
  const comPodio = (lista) => CELULAR.matches && lista.length >= 3;

  function montarFiltros() {
    $("#f-faixa").innerHTML = '<option value="todas">Todas as idades</option>' + FAIXAS.map((f) => '<option value="' + f.id + '">' + f.label + "</option>").join("");
    $("#f-uni").innerHTML = '<option value="__all">Todas as unidades</option>' +
      UNIDADES.map((u) => '<option value="' + esc(u.nome) + '">' + esc(u.nome) + " (" + u.sigla + ")</option>").join("");
    $("#f-sexo").value = F.s; $("#f-faixa").value = F.faixa; $("#f-uni").value = F.uni;
  }
  function lerFiltros() {
    F.s = $("#f-sexo").value; F.faixa = $("#f-faixa").value; F.dist = +$("#f-dist").value; F.uni = $("#f-uni").value;
  }

  /* filtros a um toque (celular e desktop). Espelham os selects escondidos,
     que continuam sendo a fonte da verdade. */
  let antesDoGeral = null; // sexo e idade de antes de ligar o Geral (desligar volta para eles)
  function montarFiltrosCelular() {
    $("#mf-resumo").addEventListener("click", abrirFiltros);
    // fora do filtro, o "Você" leva para a sua categoria em vez de abrir o perfil
    $("#voce").addEventListener("click", (e) => {
      if (!e.currentTarget.dataset.minha || !EU) return;
      e.preventDefault();
      aplicarFiltros({ s: EU.s, faixa: faixaDe(EU).id, uni: "__all" });
      renderRanking();
      scrollTo({ top: 0, behavior: REDUZ ? "auto" : "smooth" });
    });
    posicionarFiltros();
    // a letra da categoria sempre à vista; "anos" só no celular — no desktop o título "Faixa etária" já diz
    $("#mf-faixa").innerHTML = '<button type="button" class="chip-btn" data-mf-f="todas"><span>Todas<span class="chip-anos"> as idades</span></span></button>' + FAIXAS.map((f) =>
      '<button type="button" class="chip-btn" data-mf-f="' + f.id + '"><b class="chip-cat">' + f.letra + "</b><span>" + f.idade + '<span class="chip-anos"> anos</span></span></button>').join("");
    $(".mf__grp--uni").hidden = !VARIAS_UNIDADES; // uma unidade só: não há o que escolher
    $("#mf-uni").innerHTML = '<button type="button" class="chip-btn" data-mf-u="__all">Todas as unidades</button>' +
      UNIDADES.map((u) => '<button type="button" class="chip-btn" data-mf-u="' + esc(u.nome) + '" style="--u:' + u.cor + '"><i></i>' + esc(u.nome) + "</button>").join("");
    $("#mf").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "mf-geral") {
        // Geral: homens e mulheres, todas as idades — só a unidade e a categoria continuam valendo
        const ligado = F.s === "T" && F.faixa === "todas";
        if (!ligado) { antesDoGeral = { s: F.s, faixa: F.faixa }; $("#f-sexo").value = "T"; $("#f-faixa").value = "todas"; }
        else { const v = antesDoGeral || { s: "M", faixa: "B" }; $("#f-sexo").value = v.s; $("#f-faixa").value = v.faixa; }
      }
      else if (b.dataset.mfS) $("#f-sexo").value = b.dataset.mfS;
      else if (b.dataset.mfD) $("#f-dist").value = b.dataset.mfD;
      else if (b.dataset.mfF) $("#f-faixa").value = b.dataset.mfF;
      else if (b.dataset.mfU) $("#f-uni").value = b.dataset.mfU;
      else return;
      renderRanking();
      // o botão tocado dá um pulinho com um brilho passando por ele
      if (b.classList.contains("chip-btn") && !REDUZ) {
        b.classList.remove("is-pop"); void b.offsetWidth; b.classList.add("is-pop");
        setTimeout(() => b.classList.remove("is-pop"), 900);
      }
    });
  }
  /* celular: os filtros vão para uma gaveta que sobe de baixo (fica no <body>, por cima do menu);
     no desktop voltam para o lugar deles, abaixo do título */
  const folha = document.createElement("div");
  folha.className = "folha"; folha.id = "folha"; folha.hidden = true;
  folha.innerHTML = '<div class="folha__fundo" data-fechar></div>' +
    '<div class="folha__painel" role="dialog" aria-modal="true" aria-labelledby="folha-t">' +
      '<div class="folha__alca" aria-hidden="true"></div>' +
      '<div class="folha__topo"><h2 id="folha-t">Filtros</h2><button type="button" class="folha__x" data-fechar aria-label="Fechar">' + ic("x") + "</button></div>" +
      '<div class="folha__corpo"></div>' +
      '<div class="folha__pe"><button type="button" class="btn folha__ver" id="folha-ver" data-fechar>Ver atletas</button></div>' +
    "</div>";
  document.body.appendChild(folha);
  const lugarDosFiltros = document.createComment("filtros");
  function posicionarFiltros() {
    const mf = $("#mf");
    if (CELULAR.matches) {
      if (mf.parentNode !== $(".folha__corpo", folha)) { mf.before(lugarDosFiltros); $(".folha__corpo", folha).appendChild(mf); }
    } else {
      fecharFiltros();
      if (lugarDosFiltros.parentNode) lugarDosFiltros.replaceWith(mf);
    }
  }
  function abrirFiltros() {
    folha.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("folha-aberta")));
    $("#mf-resumo").setAttribute("aria-expanded", "true");
    setTimeout(() => $(".folha__x", folha).focus({ preventScroll: true }), 50);
  }
  function fecharFiltros() {
    if (folha.hidden) return;
    document.body.classList.remove("folha-aberta");
    $("#mf-resumo").setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!document.body.classList.contains("folha-aberta")) folha.hidden = true; }, REDUZ ? 0 : 380);
  }
  folha.addEventListener("click", (e) => { if (e.target.closest("[data-fechar]")) fecharFiltros(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFiltros(); });

  // o botão escolhido sempre fica à vista na fileira
  function trazerParaVista(fila, btn) {
    if (!btn) return;
    const esq = btn.offsetLeft - 16, dir = btn.offsetLeft + btn.offsetWidth + 16;
    if (esq < fila.scrollLeft || dir > fila.scrollLeft + fila.clientWidth) {
      fila.scrollTo({ left: Math.max(0, esq), behavior: REDUZ ? "auto" : "smooth" });
    }
  }
  function sincronizarFiltrosCelular() {
    $$("[data-mf-s]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mfS === F.s)));
    $$("[data-mf-d]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.mfD === F.dist)));
    $$("[data-mf-f]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mfF === F.faixa)));
    $$("[data-mf-u]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mfU === F.uni)));
    const geral = F.s === "T" && F.faixa === "todas";
    $("#mf-geral").setAttribute("aria-pressed", String(geral));
    // a barra do celular mostra o que está escolhido
    const fx = FMAP[F.faixa], uni = F.uni === "__all" ? null : UMAP[F.uni];
    $("#mf-resumo-itens").innerHTML = (geral ? ["<b>Geral</b>"] : ["<b>" + (SEXO_CURTO[F.s] || SEXOS[F.s]) + "</b>", fx.letra ? '<span class="resumo__cat">' + fx.letra + "</span>" + fx.idade : "Todas as idades"])
      .concat([distLbl(F.dist)], uni ? ['<i style="--u:' + uni.cor + '"></i>' + uni.sigla] : []) // unidade só aparece quando há uma escolhida
      .map((p) => '<span class="resumo__item">' + p + "</span>").join("");
    $("#mf-geral-sub").textContent = "Homens e mulheres, todas as idades" + (VARIAS_UNIDADES ? " · " + (F.uni === "__all" ? "todas as unidades" : F.uni) : "");
    trazerParaVista($("#mf-faixa"), $('#mf-faixa [aria-pressed="true"]'));
    trazerParaVista($("#mf-uni"), $('#mf-uni [aria-pressed="true"]'));
    // a pílula verde desliza até o botão escolhido
    $$("#mf .mf__seg").forEach((seg) => {
      const bs = $$("button", seg);
      seg.style.setProperty("--idx", Math.max(0, bs.findIndex((b) => b.getAttribute("aria-pressed") === "true")));
    });
    // o topo da página ganha a cor da unidade escolhida
    $('[data-view="ranking"] .hero').style.setProperty("--glow",
      F.uni === "__all" ? "var(--accent-wash)" : "color-mix(in srgb, " + UMAP[F.uni].cor + " 20%, transparent)");
  }
  function aplicarFiltros(o) {
    Object.assign(F, o);
    if (DISTS.indexOf(F.dist) < 0) F.dist = 500;
    $("#f-sexo").value = F.s; $("#f-faixa").value = F.faixa; $("#f-dist").value = String(F.dist); $("#f-uni").value = F.uni;
  }

  // uma posição do pódio — a mesma no ranking e no telão (no telão o nome não é link e não tem "Você")
  function raiaHTML(r, i, lider, ehRec, noTelao, comSexo) {
    const gap = r.t - lider, pct = Math.max(22, 100 - (gap / lider) * 320);
    return '<article class="lane lane--' + (i + 1) + ' spot" style="--u:' + UMAP[r.a.u].cor + ";--i:" + i + '" data-atleta="' + r.a.id + '">' +
      (i === 0 ? '<span class="lane__shine" aria-hidden="true"></span>' : "") +
      '<div class="lane__pos">' + (i + 1) + "</div>" +
      '<div class="lane__body"><div class="lane__name">' + (noTelao ? esc(r.a.n) : linkAtleta(r.a)) +
      (i === 0 ? (ehRec ? ' <span class="tag tag--rec">Recorde</span>' : ' <span class="tag tag--lead">Líder</span>') : "") +
      (r.a.me && !noTelao ? ' <span class="tag tag--pr">Você</span>' : "") + "</div>" +
      '<div class="lane__meta">' + selo(r.a.u) +
      (comSexo ? '<span class="mi"><i></i>' + SEXOS[r.a.s] + "</span>" : "") +
      '<span class="mi"><i></i>' + r.a.i + " anos · Cat. " + faixaDe(r.a).letra + "</span>" +
      (r.w != null ? '<span class="mi"><i></i>' + r.w + " W médios</span>" : "") +
      '<span class="mi"><i></i>' + dataCurta(r.d) + "</span>" +
      (gap > 0 ? '<span class="mi mi--gap"><i></i>+' + gap.toFixed(1) + "s do líder</span>" : "") + "</div>" +
      '<div class="gap"><span class="gap__fill" style="--w:' + pct.toFixed(1) + '%"><span class="boat">' + BARCO + "</span></span></div></div>" +
      '<div class="lane__time"><b>' + fmt(r.t) + "</b>" + (r.sp ? "<em>" + r.sp + " /500m</em>" : "") + "</div></article>";
  }

  /* tabela de todos os atletas: começa com 10, "ver mais" abre de 10 em 10, a lupa busca pelo nome */
  const PASSO = 10;
  let rkAtual = { lista: [], categoria: [] }, rkMostra = PASSO, rkBusca = "";
  let rankingNoCelular = null; // em qual modo o ranking foi desenhado por último

  function renderRanking() {
    lerFiltros();
    sincronizarFiltrosCelular();
    rankingNoCelular = CELULAR.matches;
    const categoria = classificar({ s: F.s, faixa: F.faixa, dist: F.dist });
    const lista = F.uni === "__all" ? categoria : categoria.filter((r) => r.a.u === F.uni);
    rkAtual = { lista, categoria };
    rkMostra = PASSO;

    // cada pedaço fica inteiro na quebra de linha ("20–24 anos" não parte no traço)
    $("#ctx-title").innerHTML = rotuloCategoria(F.s, F.faixa, F.dist, F.uni)
      .map((p) => '<span class="nw">' + esc(p) + "</span>").join(" · ");

    /* pódio — top 5 nas raias do desktop; no celular, os 3 primeiros em degraus */
    const lanes = $("#lanes");
    lanes.innerHTML = !lista.length ? "" : CELULAR.matches ? (comPodio(lista) ? podioCelular(lista, categoria) : "") :
      lista.slice(0, TOP).map((r, i) => raiaHTML(r, i, lista[0].t, i === 0 && r === categoria[0], false, F.s === "T")).join("");
    renderVoce(lista);
    $("#folha-ver").textContent = "Ver " + lista.length + " atleta" + (lista.length === 1 ? "" : "s");
    renderTabela();
    renderLateral();
  }

  function renderTabela() {
    const { lista, categoria } = rkAtual, host = $("#tablehost"), pe = $("#rk-foot");
    const lider = lista.length ? lista[0].t : 0, q = normal(rkBusca.trim());
    const todos = lista.map((r, i) => ({ r, pos: i + 1 }));
    const achados = q ? todos.filter((x) => normal(x.r.a.n).indexOf(q) >= 0) : todos;
    const inicio = !q && comPodio(lista) ? 3 : 0; // os 3 primeiros já estão no pódio do celular
    const vis = q ? achados : achados.slice(inicio, inicio + rkMostra);
    const rot = rotuloCategoria(F.s, F.faixa, F.dist, F.uni).join(" · ");
    $("#rk-info").textContent = (q ? achados.length + " de " + lista.length : lista.length) + " atleta" + (lista.length === 1 ? "" : "s") + " · " + rot;

    pe.innerHTML = "";
    if (!lista.length) {
      const geral = F.s === "T" && F.faixa === "todas" && F.uni === "__all";
      host.innerHTML = geral
        ? '<div class="empty"><b>Nenhum tempo lançado ainda</b>Assim que o professor lançar o primeiro tempo, ele aparece aqui.</div>'
        : '<div class="empty"><b>Nenhum tempo nessa categoria</b>Ainda não há resultado para essa combinação. Experimente o Geral ou peça ao professor para lançar.</div>';
      return;
    }
    if (!vis.length && !q) { host.innerHTML = ""; return; } // só os 3 do pódio
    if (!vis.length) {
      host.innerHTML = '<div class="empty"><b>Ninguém com “' + esc(rkBusca.trim()) + '” aqui</b>A busca olha só esta categoria. Para procurar em todos os atletas, use o Geral' + (VARIAS_UNIDADES ? " com todas as unidades" : "") + ".</div>";
      return;
    }
    if (CELULAR.matches) host.innerHTML = listaSimples(vis, categoria, lider);
    else {
      const comSplit = F.dist !== BT;
      host.innerHTML = "<table><thead><tr><th>Pos</th><th>Atleta</th><th>Tempo</th>" + (comSplit ? '<th>Split /500m</th><th class="num">Watts</th>' : "") +
        '<th class="num">Idade</th><th>Cat.</th><th>Data</th><th>Unidade</th><th class="num">Dif.</th></tr></thead><tbody>' +
        vis.map(({ r, pos }, k) =>
          '<tr class="' + (r.a.me ? "me" : "") + (pos <= 3 ? " top" : "") + '" style="--u:' + UMAP[r.a.u].cor + ";--i:" + Math.min(k, 12) + '">' +
          '<td class="pos" data-l="Posição">' + pos + "º</td>" +
          '<td class="nome" data-l="Atleta">' + linkAtleta(r.a) + (F.s === "T" ? ' <span class="tag tag--muted">' + SEXO_CURTO[r.a.s] + "</span>" : "") + (r.a.me ? ' <span class="tag tag--pr">Você</span>' : "") + "</td>" +
          '<td class="t" data-l="Tempo">' + fmt(r.t) + "</td>" +
          (comSplit ? '<td class="sec" data-l="Split /500m">' + r.sp + "</td>" + '<td class="sec num" data-l="Watts">' + r.w + "</td>" : "") +
          '<td class="sec num" data-l="Idade">' + r.a.i + "</td>" +
          '<td class="sec" data-l="Categoria"><span class="catl">' + faixaDe(r.a).letra + "</span></td>" +
          '<td class="sec" data-l="Data">' + dataCurta(r.d) + "</td>" +
          '<td class="uni" data-l="Unidade">' + selo(r.a.u) + "</td>" +
          '<td class="num dif" data-l="Dif. do líder"><span class="delta">' + (pos === 1 ? "líder" : "+" + (r.t - lider).toFixed(1) + "s") + "</span></td></tr>"
        ).join("") + "</tbody></table>";
    }
    const falta = q ? 0 : lista.length - inicio - vis.length;
    if (falta > 0) {
      pe.innerHTML = '<button type="button" class="btn btn--ghost" data-mais="' + PASSO + '">' + ic("plus") + "Ver mais " + Math.min(PASSO, falta) + "</button>" +
        (falta > PASSO ? '<button type="button" class="btn btn--ghost" data-mais="tudo">Ver todos os ' + lista.length + "</button>" : "");
    } else if (!q && lista.length - inicio > PASSO) {
      pe.innerHTML = '<button type="button" class="btn btn--ghost" data-mais="menos">Mostrar menos</button>';
    }
  }

  let evoDist = 500;
  function renderLateral() {
    const recs = DISTS.map((dist) => ({ dist, r: classificar({ s: F.s, faixa: F.faixa, dist })[0] }));
    const evo = evolucaoTotal(evoDist);
    $("#rk-side").innerHTML =
      '<section class="card spot"><div class="card__head"><h3>Recordes da casa</h3>' +
      '<button type="button" class="ibtn-share" data-cartao-rec aria-label="Compartilhar o recorde de ' + distLbl(F.dist) + '">' + ic("share") + "<span>Card</span></button></div>" +
      '<p class="card__hint">' + esc(rotuloCategoria(F.s, F.faixa).join(" · ")) + " · toque para ver a categoria</p>" +
      '<div class="reclist">' + recs.map((x) =>
        '<button type="button" class="rec" data-dist="' + x.dist + '" aria-pressed="' + (x.dist === F.dist) + '">' +
        '<span class="rec__d">' + distLbl(x.dist) + "</span>" +
        '<span class="rec__who">' + (x.r ? "<b>" + esc(x.r.a.n) + "</b><span>" + UMAP[x.r.a.u].sigla + " · " + dataCurta(x.r.d) + "</span>" : "<b>—</b><span>sem tempo ainda</span>") + "</span>" +
        '<span class="rec__t">' + (x.r ? fmt(x.r.t) : "—") + "</span></button>").join("") + "</div></section>" +
      '<section class="card spot"><h3>Quem mais evoluiu</h3>' +
      '<div class="seg seg--evo" id="evo-dist" role="group" aria-label="Categoria da evolução">' +
      DISTS.map((d) => '<button type="button" data-evo="' + d + '" aria-pressed="' + (d === evoDist) + '">' + distLbl(d) + "</button>").join("") + "</div>" +
      '<p class="card__hint">' + esc(rotuloCategoria(F.s, F.faixa, evoDist, F.uni).join(" · ")) + " · do primeiro teste até o melhor tempo</p>" +
      (evo.length ? '<ol class="evo">' + evo.map((x, i) =>
        '<li><span class="evo__n">' + (i + 1) + '</span><span class="avatar" style="--u:' + UMAP[x.a.u].cor + '">' + iniciais(x.a.n) + "</span>" +
        '<span class="evo__who">' + linkAtleta(x.a) + "<span>" + UMAP[x.a.u].sigla + " · melhor " + fmt(x.t) + "</span></span>" +
        '<span class="evo__d">−' + x.d.toFixed(1) + "s</span></li>").join("") + "</ol>" : '<p class="card__hint">Ninguém melhorou no ' + distLbl(evoDist) + " nessa categoria desde o primeiro teste.</p>") +
      "</section>";
  }

  function ligarRanking() {
    ["f-sexo", "f-faixa", "f-dist", "f-uni"].forEach((id) => $("#" + id).addEventListener("change", renderRanking));
    $("#go").addEventListener("click", () => { renderRanking(); $(".ctx").scrollIntoView({ behavior: REDUZ ? "auto" : "smooth", block: "start" }); });
    $("#lanes").addEventListener("click", (ev) => {
      if (ev.target.closest("a")) return;
      const lane = ev.target.closest(".lane");
      if (lane) location.hash = "#/progresso/" + lane.dataset.atleta;
    });
    $("#rk-side").addEventListener("click", (ev) => {
      const e = ev.target.closest("[data-evo]");
      if (e) { evoDist = +e.dataset.evo; renderLateral(); return; }
      const b = ev.target.closest(".rec[data-dist]");
      if (!b) return;
      $("#f-dist").value = b.dataset.dist; renderRanking();
    });
    $("#rk-busca").addEventListener("input", (ev) => { rkBusca = ev.target.value; renderTabela(); });
    $("#rk-foot").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-mais]");
      if (!b) return;
      const v = b.dataset.mais;
      if (v === "menos") {
        rkMostra = PASSO;
        $("#rk-todos").scrollIntoView({ behavior: REDUZ ? "auto" : "smooth", block: "start" });
      } else rkMostra = v === "tudo" ? rkAtual.lista.length : rkMostra + PASSO;
      renderTabela();
    });
  }

  /* ============================================================ MEU PROGRESSO */
  function perfil(a) {
    const ts = testes().filter((t) => t.a === a.id).sort((x, y) => x.d - y.d);
    const P = { a, ts, n: ts.length, prs: 0, prIds: {}, best: {}, porDist: { 500: [], 1000: [], [BT]: [] }, fx: faixaDe(a), lider: [], rk: {} };
    ts.forEach((t) => {
      const mb = P.best[t.dist];
      if (mb != null && t.t < mb) { P.prs++; P.prIds[t.id] = 1; }
      if (mb == null || t.t < mb) P.best[t.dist] = t.t;
      P.porDist[t.dist].push(t);
    });
    P.dists = Object.keys(P.best).length;
    P.meses = new Set(ts.map((t) => t.d.getFullYear() + "-" + t.d.getMonth())).size;
    DISTS.forEach((dist) => {
      const rk = classificar({ s: a.s, faixa: P.fx.id, dist });
      const i = rk.findIndex((r) => r.a.id === a.id);
      P.rk[dist] = { rk, i };
      if (i === 0) P.lider.push(dist);
    });
    P.pos = P.rk[500].i >= 0 ? P.rk[500].i + 1 : null;
    P.total = P.rk[500].rk.length;
    // evolução do primeiro teste de 500m até o melhor (sem recorte de período)
    const ts5 = P.porDist[500].slice().sort((x, y) => x.d - y.d);
    P.evo = ts5.length > 1 ? Math.max(0, r1(ts5[0].t - Math.min.apply(null, ts5.map((t) => t.t)))) : 0;
    P.conq = conquistas(P);
    P.nConq = P.conq.filter((c) => c.ok).length;
    P.xp = P.n * 40 + P.prs * 90 + P.nConq * 150;
    let li = NIVEIS.length - 1;
    while (li > 0 && P.xp < NIVEIS[li].min) li--;
    P.nivel = li + 1; P.nivelNome = NIVEIS[li].n; P.prox = NIVEIS[li + 1] || null;
    P.xpPct = P.prox ? (P.xp - NIVEIS[li].min) / (P.prox.min - NIVEIS[li].min) : 1;
    return P;
  }

  function conquistas(P) {
    const M = P.a.s === "M";
    const sub = M ? 100 : 115, subL = M ? "1:40" : "1:55";
    const mil = M ? 210 : 240, milL = M ? "3:30" : "4:00";
    const b5 = P.best[500], b1 = P.best[1000];
    const cl = (v) => Math.max(0, Math.min(1, v));
    return [
      { nome: "Primeira remada", desc: "Primeiro teste validado", ico: "star", ok: P.n >= 1, prog: cl(P.n), st: P.n ? P.n + " testes no total" : "0/1" },
      { nome: "Superação", desc: "Bater o próprio recorde", ico: "trend", ok: P.prs >= 1, prog: cl(P.prs), st: P.prs + " recorde" + (P.prs === 1 ? "" : "s") + " pessoa" + (P.prs === 1 ? "l" : "is") },
      { nome: "Três categorias", desc: "500m, 1.000m e best time testados", ico: "layers", ok: P.dists === 3, prog: P.dists / 3, st: P.dists + "/3 categorias" },
      { nome: "Constância", desc: "Testes em 6 meses diferentes", ico: "calendar", ok: P.meses >= 6, prog: cl(P.meses / 6), st: Math.min(P.meses, 6) + "/6 meses" },
      { nome: "Top 5 da faixa", desc: "Entre os 5 melhores no 500m", ico: "medal", ok: !!P.pos && P.pos <= 5, prog: P.pos ? cl(5 / P.pos) : 0, st: P.pos ? "Hoje: " + P.pos + "º de " + P.total : "Sem 500m" },
      { nome: "Pódio", desc: "Top 3 da faixa no 500m", ico: "podium", ok: !!P.pos && P.pos <= 3, prog: P.pos ? cl(3 / P.pos) : 0, st: P.pos ? "Hoje: " + P.pos + "º" : "Sem 500m", gold: true },
      { nome: "Recordista da casa", desc: "1º da faixa em alguma categoria", ico: "crown", ok: P.lider.length > 0, prog: P.lider.length ? 1 : 0, st: P.lider.length ? "Recorde no " + P.lider.map(distLbl).join(", ") : "Ainda não", gold: true },
      { nome: "Sub-" + subL, desc: "500m abaixo de " + subL, ico: "bolt", ok: b5 != null && b5 < sub, prog: b5 ? cl(sub / b5) : 0, st: b5 == null ? "Sem 500m" : b5 < sub ? "Melhor: " + fmt(b5) : "Faltam " + r1(b5 - sub + 0.1).toFixed(1) + "s" },
      { nome: "Motor de 1.000m", desc: "1.000m abaixo de " + milL, ico: "gauge", ok: b1 != null && b1 < mil, prog: b1 ? cl(mil / b1) : 0, st: b1 == null ? "Sem 1.000m" : b1 < mil ? "Melhor: " + fmt(b1) : "Faltam " + r1(b1 - mil + 0.1).toFixed(1) + "s" },
      { nome: "Evolução relâmpago", desc: "−5s no 500m desde o primeiro teste", ico: "flame", ok: P.evo >= 5, prog: cl(P.evo / 5), st: "−" + P.evo.toFixed(1) + "s de 5s" },
    ];
  }

  let pgDist = 500, pgAtleta = null;

  function preencherSeletorAtleta() {
    // dois "Lucas B." na lista: a idade diferencia (o nome completo não é público)
    const repete = {}; ATLETAS.forEach((a) => (repete[a.n] = (repete[a.n] || 0) + 1));
    $("#pg-atleta").innerHTML = UNIDADES.map((u) => {
      const doa = ATLETAS.filter((a) => a.u === u.nome).sort((x, y) => x.n.localeCompare(y.n, "pt-BR") || x.i - y.i);
      return doa.length ? '<optgroup label="' + esc(u.nome) + '">' + doa
        .map((a) => '<option value="' + a.id + '">' + esc(a.n) + (repete[a.n] > 1 ? " · " + a.i + " anos" : "") + (a.me ? " (você)" : "") + "</option>").join("") + "</optgroup>" : "";
    }).join("");
  }
  function montarSeletorAtleta() {
    preencherSeletorAtleta();
    $("#pg-atleta").addEventListener("change", (e) => { location.hash = "#/progresso/" + e.target.value; });
  }

  function renderProgresso(id) {
    const a = AMAP[id] || EU || ATLETAS[0];
    if (!a) {
      $("#pg").innerHTML = '<div class="stack"><section class="card rise"><div class="empty"><b>Nenhum atleta cadastrado ainda</b>' +
        "Assim que o professor cadastrar os atletas e lançar os primeiros tempos, cada um ganha o seu painel aqui.</div></section></div>";
      return;
    }
    if (pgAtleta !== a.id) pgDist = 500;
    pgAtleta = a.id;
    $("#pg-atleta").value = a.id;
    const P = perfil(a), u = UMAP[a.u], voce = a.me ? "Você" : primeiro(a.n);
    const desde = P.ts.length ? MESES[P.ts[0].d.getMonth()] + "/" + P.ts[0].d.getFullYear() : null;

    let html =
      '<section class="profile spot rise" style="--u:' + u.cor + '">' +
      '<div class="ring" style="--p:' + P.xpPct.toFixed(3) + '"><div class="ring__in"><span class="ring__av">' + iniciais(a.n) + '</span></div><span class="ring__lvl">NÍVEL ' + P.nivel + "</span></div>" +
      '<div class="profile__id"><p class="eyebrow">' + (a.s === "M" ? "Masculino" : "Feminino") + " · " + P.fx.label + "</p>" +
      "<h2>" + esc(a.n) + "</h2>" +
      (DEMO ? "" : '<button type="button" class="btn btn--ghost btn--sm sou-eu" data-sou-eu="' + a.id + '" aria-pressed="' + !!a.me + '">' +
        (a.me ? ic("check") + "Este sou eu" : "Sou eu — marcar neste aparelho") + "</button>") +
      (temAvisos() && a.me ? botaoAvisos(a) : "") +
      '<div class="profile__meta">' + selo(a.u) + '<span class="dot"></span><span>' + a.i + " anos</span>" +
      (desde ? '<span class="dot"></span><span>no studio desde ' + desde + "</span>" : "") + "</div>" +
      '<div class="xp"><div class="xp__top"><b>' + P.nivelNome + "</b><span>" + P.xp.toLocaleString("pt-BR") + (P.prox ? " / " + P.prox.min.toLocaleString("pt-BR") : "") + " XP</span></div>" +
      '<div class="xp__bar"><i style="--w:' + (P.xpPct * 100).toFixed(1) + '%"></i></div>' +
      '<p class="xp__hint">' + (P.prox ? "Faltam <b>" + (P.prox.min - P.xp).toLocaleString("pt-BR") + " XP</b> para <b>" + P.prox.n + '</b><span class="xp__rules"> · teste = 40 · recorde pessoal = 90 · conquista = 150</span>'
        : "Nível máximo. Agora é defender o posto.") + "</p></div></div>";

    if (!P.n) {
      html += '<div class="ptiles"><div class="ptile"><span>Testes</span><b>0</b></div><div class="ptile"><span>Na faixa</span><b>—</b></div></div></section>' +
        '<div class="stack"><section class="card rise" style="--d:1"><div class="empty"><b>Nenhum teste validado ainda</b>' +
        esc(primeiro(a.n)) + " acabou de chegar. Assim que o professor validar o primeiro tempo, o painel ganha vida.<br>" +
        '<a class="btn" href="#/professor">Ir para a área do professor ' + ic("arrow") + "</a></div></section></div>";
      $("#pg").innerHTML = html;
      return;
    }

    html += '<div class="ptiles">' +
      // recorde e posição de cada categoria ficam em "Posição por categoria" — aqui, o que não aparece em outro lugar
      '<div class="ptile ptile--brass"><span>Recordes batidos</span><b data-count="' + P.prs + '" data-fmt="int">' + P.prs + "</b></div>" +
      '<div class="ptile"><span>Conquistas</span><b data-count="' + P.nConq + '" data-fmt="int">' + P.nConq + "</b><small>de " + P.conq.length + "</small></div>" +
      '<div class="ptile ptile--up"><span>Evolução total</span><b data-count="' + P.evo + '" data-fmt="menos">−' + P.evo.toFixed(1) + "s</b></div>" +
      '<div class="ptile"><span>Testes validados</span><b data-count="' + P.n + '" data-fmt="int">' + P.n + "</b></div>" +
      "</div>" + (P.best[500] ? '<button type="button" class="btn btn--ghost pg-card" data-cartao-pg="' + a.id + '">' + ic("share") + "Compartilhar meu recorde</button>" : "") +
      "</section>";

    /* gráfico + alvo + posições */
    html += '<div class="pgrid"><section class="card spot rise" style="--d:1">' +
      '<div class="card__head"><div><h3>Evolução</h3><p class="card__hint">A linha sobe quando o tempo cai · ponto branco = recorde pessoal</p></div>' +
      '<div class="seg" id="pg-dist" role="group" aria-label="Categoria do gráfico">' +
      DISTS.map((d) => '<button type="button" data-d="' + d + '" aria-pressed="' + (d === pgDist) + '"' + (P.porDist[d].length ? "" : " disabled") + ">" + distLbl(d) + "</button>").join("") +
      '</div></div><div class="chart" id="pg-chart" style="--u:' + u.cor + '"></div>' +
      '<div class="chart__legend"><span><i style="background:' + u.cor + '"></i>Teste validado</span><span><i style="background:var(--brass)"></i>Recorde pessoal</span></div></section><div>';

    html += alvoCard(P, voce, u) + posicoesCard(P) + "</div></div>";

    /* conquistas */
    html += '<div class="stack"><section class="card rise" style="--d:3"><div class="card__head"><div><h3>Conquistas</h3><p class="card__hint">' +
      P.nConq + " de " + P.conq.length + ' desbloqueadas · cada uma vale 150 XP</p></div></div><div class="bgrid">' +
      P.conq.map((c, i) => {
        const cls = c.ok ? (c.gold ? "bdg bdg--gold" : "bdg bdg--on") : "bdg";
        return '<div class="' + cls + '" style="--i:' + i + '"><span class="bdg__ico">' + ic(c.ico) + (c.ok ? "" : '<span class="bdg__lock">' + ic("lock") + "</span>") + "</span>" +
          "<b>" + esc(c.nome) + "</b><p>" + esc(c.desc) + "</p>" +
          (c.ok ? "" : '<div class="bdg__prog"><i style="--w:' + (c.prog * 100).toFixed(0) + '%"></i></div>') +
          '<span class="bdg__st">' + (c.ok ? "✓ " : "") + esc(c.st) + "</span></div>";
      }).join("") + "</div></section>";

    /* histórico */
    const hist = P.ts.slice().reverse();
    html += '<section class="card rise" style="--d:4"><div class="card__head"><div><h3>Histórico de testes</h3><p class="card__hint">' + P.n + " testes · todos validados por professor</p></div></div>" +
      '<div class="tablewrap tablewrap--flat" style="box-shadow:none"><table class="hist" id="pg-hist"><thead><tr><th>Data</th><th>Categoria</th><th>Tempo</th><th>Split /500m</th><th class="num">Watts</th><th>Marca</th><th>Validado por</th></tr></thead><tbody>' +
      hist.map((t, k) => '<tr class="' + (k >= 5 ? "xtra" : "") + '" style="--u:' + u.cor + ";--i:" + Math.min(k, 12) + '">' +
        '<td class="pos" data-l="Data">' + dataCurta(t.d) + "</td>" +
        '<td class="nome" data-l="Categoria">' + distLbl(t.dist) + "</td>" +
        '<td class="t" data-l="Tempo">' + fmt(t.t) + "</td>" +
        '<td class="sec" data-l="Split /500m">' + (split(t.t, t.dist) || "—") + "</td>" +
        '<td class="sec num" data-l="Watts">' + (watts(t.t, t.dist) || "—") + "</td>" +
        '<td class="marca" data-l="Marca">' + (P.prIds[t.id] ? '<span class="tag tag--pr">Recorde pessoal</span>' : t.t === P.best[t.dist] ? '<span class="tag tag--pr">Melhor marca</span>' : '<span class="tag tag--muted">—</span>') + "</td>" +
        '<td class="sec" data-l="Validado por">' + esc(curto(t.prof || "")) + "</td></tr>").join("") +
      "</tbody></table></div>" +
      (hist.length > 5 ? '<button type="button" class="btn btn--ghost btn--block histmore" data-hist>Ver os ' + hist.length + " testes</button>" : "") +
      "</section></div>";

    $("#pg").innerHTML = html;
    contar($("#pg"));
    desenharGrafico(P);
  }

  function alvoCard(P, voce, u) {
    const R = P.rk[500];
    if (R.i < 0) return '<section class="card spot rise" style="--d:2"><h3>Próximo alvo</h3><p class="card__hint">Sem tempo de 500m ainda.</p></section>';
    const eu = R.rk[R.i];
    let a, b, txt, sub, xa, xb;
    if (R.i === 0) {
      const seg = R.rk[1];
      if (!seg) {
        return '<section class="card spot rise" style="--d:2"><h3>Próximo alvo</h3><p class="card__hint">500m · ' + P.fx.label + "</p>" +
          '<p class="target__txt">' + voce + " é o único na faixa. Qualquer tempo novo é recorde.</p></section>";
      }
      const gap = seg.t - eu.t;
      a = { r: eu, me: true }; b = { r: seg };
      xa = 88; xb = Math.max(18, 88 - gap * 13);
      txt = (P.a.me ? "Você é" : esc(primeiro(P.a.n)) + " é") + " <b>1º da faixa</b>. " + linkAtleta(seg.a) + " vem atrás, a <b>" + gap.toFixed(1) + "s</b>.";
      sub = "Missão: defender o recorde de <b>" + fmt(eu.t) + "</b> no próximo dia de teste.";
    } else {
      const alvo = R.rk[R.i - 1], gap = eu.t - alvo.t;
      a = { r: alvo }; b = { r: eu, me: true };
      xa = 88; xb = Math.max(18, 88 - gap * 13);
      txt = "Faltam <b>" + gap.toFixed(1) + "s</b> para passar " + linkAtleta(alvo.a) + " e assumir o <b>" + R.i + "º lugar</b>.";
      sub = "Meta do próximo teste: fechar o 500m em <b>" + fmt(alvo.t - 0.1) + "</b> (" + watts(alvo.t - 0.1, 500) + " W médios).";
    }
    const barco = (o, x, cls) => '<div class="tboat ' + cls + (o.me ? " tboat--me" : "") + '" style="--x:' + x + "%;--u:" + UMAP[o.r.a.u].cor + '">' + BARCO +
      "<small>" + (o.me ? voce : esc(primeiro(o.r.a.n))) + " · " + fmt(o.r.t) + "</small></div>";
    return '<section class="card spot rise" style="--d:2"><h3>Próximo alvo</h3><p class="card__hint">500m · ' + P.fx.label + " · classificação geral</p>" +
      '<div class="tlane" aria-hidden="true"><span class="tlane__finish"></span>' + barco(a, xa, "tboat--a") + barco(b, xb, "tboat--b") + "</div>" +
      '<p class="target__txt">' + txt + '</p><p class="target__sub">' + sub + "</p></section>";
  }

  function posicoesCard(P) {
    return '<section class="card spot rise" style="--d:3"><h3>Posição por categoria</h3><p class="card__hint">' + P.fx.label + ' · toque para abrir no ranking</p><div class="poslist">' +
      DISTS.map((dist) => {
        const R = P.rk[dist];
        if (R.i < 0) return '<button type="button" class="posrow" disabled><span class="posrow__d">' + distLbl(dist) + '</span><span class="posrow__p">—<small>sem teste</small></span><span class="posrow__t">—</span></button>';
        return '<button type="button" class="posrow' + (R.i === 0 ? " posrow--lead" : "") + '" data-rank="' + P.a.s + "|" + P.fx.id + "|" + dist + '">' +
          '<span class="posrow__d">' + distLbl(dist) + '</span><span class="posrow__p">' + (R.i + 1) + "º<small>de " + R.rk.length + "</small></span>" +
          '<span class="posrow__t">' + fmt(R.rk[R.i].t) + "</span></button>";
      }).join("") + "</div></section>";
  }

  function desenharGrafico(P) {
    const box = $("#pg-chart");
    if (!box) return;
    const lista = P.porDist[pgDist];
    if (lista.length < 2) {
      box.innerHTML = '<p class="chart__msg">' + (lista.length ? "Só um teste de " + distLbl(pgDist) + " até agora (" + fmt(lista[0].t) + "). O gráfico aparece a partir do segundo." : "Sem testes nessa categoria.") + "</p>";
      return;
    }
    // desenha na largura real do cartão: no celular os rótulos não encolhem
    const W = Math.max(280, Math.round(box.clientWidth || 640)), H = W < 520 ? 220 : Math.round(W * 0.45), pl = 50, pr = 18, pt = 28, pb = 30;
    const ts = lista.map((t) => t.t), tmin = Math.min.apply(null, ts), tmax = Math.max.apply(null, ts);
    const pad = Math.max(0.6, (tmax - tmin) * 0.18), lo = tmin - pad, hi = tmax + pad;
    const x0 = lista[0].d.getTime(), x1 = Math.max(lista[lista.length - 1].d.getTime(), x0 + DIA);
    const X = (d) => pl + ((d.getTime() - x0) / (x1 - x0)) * (W - pl - pr);
    const Y = (t) => pt + ((t - lo) / (hi - lo)) * (H - pt - pb); // tempo menor fica mais alto
    let g = "";
    for (let k = 0; k <= 4; k++) {
      const v = lo + ((hi - lo) * k) / 4, y = Y(v);
      g += '<line class="gl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>' +
        '<text class="lab" x="' + (pl - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + fmt(v) + "</text>";
    }
    g += '<text class="lab lab--up" x="' + (pl - 8) + '" y="' + (pt - 10) + '" text-anchor="end">▲ mais rápido</text>';
    let ultimoMes = "";
    lista.forEach((t) => {
      const m = MESES[t.d.getMonth()] + (t.d.getMonth() === 0 ? "/" + String(t.d.getFullYear()).slice(-2) : "");
      if (m === ultimoMes) return; ultimoMes = m;
      g += '<text class="lab" x="' + X(t.d).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + m + "</text>";
    });
    const pts = lista.map((t) => [X(t.d), Y(t.t)]);
    const linha = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const area = linha + " L" + pts[pts.length - 1][0].toFixed(1) + " " + (H - pb) + " L" + pts[0][0].toFixed(1) + " " + (H - pb) + " Z";
    box.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Evolução no ' + distLbl(pgDist) + ": de " + fmt(lista[0].t) + " para " + fmt(lista[lista.length - 1].t) + '">' +
      '<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--u);stop-opacity:.32"/><stop offset="1" style="stop-color:var(--u);stop-opacity:0"/></linearGradient></defs>' +
      g + '<path class="area" d="' + area + '" fill="url(#cg)"/>' +
      '<line class="guide" x1="0" x2="0" y1="' + pt + '" y2="' + (H - pb) + '"/>' +
      '<path class="line" d="' + linha + '"/>' +
      lista.map((t, i) => '<circle class="pt' + (P.prIds[t.id] ? " pt--pr" : "") + '" cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="4.5" style="transition-delay:' + (0.25 + i * 0.06).toFixed(2) + 's"/>').join("") +
      '<rect x="' + pl + '" y="0" width="' + (W - pl - pr) + '" height="' + H + '" fill="transparent" class="hit"/>' +
      '</svg><div class="tip" id="pg-tip"></div>';

    const path = $(".line", box), L = path.getTotalLength();
    if (!REDUZ) {
      path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
      path.getBoundingClientRect();
      path.style.transition = "stroke-dashoffset 1.3s cubic-bezier(.22,1,.36,1)";
      requestAnimationFrame(() => { path.style.strokeDashoffset = "0"; box.classList.add("is-drawn"); });
    } else box.classList.add("is-drawn");

    const svg = $("svg", box), tip = $("#pg-tip"), guide = $(".guide", box), circles = $$(".pt", box);
    function mostrar(ev) {
      const rect = svg.getBoundingClientRect(), esc_ = rect.width / W;
      const xv = (ev.clientX - rect.left) / esc_;
      let k = 0, dmin = Infinity;
      pts.forEach((p, i) => { const d = Math.abs(p[0] - xv); if (d < dmin) { dmin = d; k = i; } });
      const t = lista[k];
      circles.forEach((c, i) => c.setAttribute("r", i === k ? "7" : "4.5"));
      guide.setAttribute("x1", pts[k][0]); guide.setAttribute("x2", pts[k][0]); guide.classList.add("is-on");
      tip.innerHTML = "<b>" + fmt(t.t) + (P.prIds[t.id] ? '<span class="tag tag--rec">PR</span>' : "") + "</b><span>" + dataCurta(t.d) + (t.dist === BT ? "" : " · " + split(t.t, t.dist) + "/500m · " + watts(t.t, t.dist) + " W") + "</span>";
      tip.style.left = svg.offsetLeft + pts[k][0] * esc_ + "px"; tip.style.top = svg.offsetTop + pts[k][1] * esc_ + "px";
      tip.classList.add("is-on");
    }
    function esconder() { tip.classList.remove("is-on"); guide.classList.remove("is-on"); circles.forEach((c) => c.setAttribute("r", "4.5")); }
    svg.addEventListener("pointermove", mostrar);
    svg.addEventListener("pointerdown", mostrar);
    svg.addEventListener("pointerleave", esconder);
  }

  function ligarProgresso() {
    $("#pg").addEventListener("click", (ev) => {
      const eu = ev.target.closest("[data-sou-eu]");
      if (eu) {
        const id = eu.dataset.souEu, ja = EU && EU.id === id;
        marcarEu(ja ? null : id);
        const av = avisosSalvos();
        if (av && av.atleta !== (ja ? null : id)) desligarAvisos(); // os avisos seguem quem está marcado como "eu"
        preencherSeletorAtleta(); renderProgresso(id);
        toast(ja ? "<b>Desmarcado.</b> Este aparelho não mostra mais o seu card." : "<b>Pronto!</b> No ranking do celular, o card “Você” mostra a sua posição.", "info");
        return;
      }
      const aviso = ev.target.closest("[data-avisos]");
      if (aviso) { trocarAvisos(aviso); return; }
      const mais = ev.target.closest("[data-hist]");
      if (mais) {
        const aberto = $("#pg-hist").classList.toggle("is-open");
        mais.textContent = aberto ? "Mostrar menos" : "Ver os " + $$("#pg-hist tbody tr").length + " testes";
        return;
      }
      const b = ev.target.closest("#pg-dist button[data-d]");
      if (!b || b.disabled) return;
      pgDist = +b.dataset.d;
      $$("#pg-dist button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      desenharGrafico(perfil(AMAP[pgAtleta]));
    });
  }

  /* ============================================================ ÁREA DO PROFESSOR */
  const exemplo = (d) => (d === 500 ? "1:42.5" : d === 1000 ? "3:35.0" : "1:35.0");
  /* demo: sessao = índice da unidade. Modo real: sessao = { token, id, nome, u } devolvido pelo banco,
     guardado só nesta aba (fechou a aba, pede o PIN de novo); o banco expira a sessão em 14 h. */
  let sessao = null, profSel = DEMO ? 1 : 0, pin = "", lDist = 500, sessaoDesde = null;
  let ATL_PROF = []; // atletas com nome completo e nascimento — só com a sessão aberta
  // na Área do professor vale o nome completo ("Lucas Boabaid"), para não confundir dois "Lucas B."
  const nomeProf = (id) => { const p = ATL_PROF.find((a) => a.id === id); return p ? p.nome : AMAP[id] ? AMAP[id].n : ""; };
  const CHAVE_SESSAO = DEMO ? "srg-prof" : "srg-prof-sessao";
  try {
    const s = sessionStorage.getItem(CHAVE_SESSAO);
    if (s != null) { sessao = DEMO ? +s : JSON.parse(s); sessaoDesde = new Date(); }
  } catch (e) {}

  function renderProfessor() {
    if (sessao == null) return renderGate();
    if (!DEMO && !ATL_PROF.length) return carregarAtletasProf().then(renderDash, () => {});
    renderDash();
  }
  async function carregarAtletasProf() {
    try { ATL_PROF = (await rpc("atletas_da_sessao", { p_token: sessao.token })) || []; }
    catch (e) { erroDoBanco(e); throw e; }
  }
  // sessão vencida ou sem internet: avisa do jeito certo
  function erroDoBanco(e) {
    if (/sessao/.test(e.codigo || "")) {
      sessao = null; try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (x) {}
      if (rotaAtual === "professor") renderGate();
      toast("<b>A sessão terminou.</b> Entre de novo com o seu PIN.", "info");
    } else if (/duplicado/.test(e.codigo || "")) toast("<b>Esse atleta já está cadastrado</b> (mesmo nome e nascimento). Procure na lista.", "info");
    else if (/nome/.test(e.codigo || "")) toast("<b>Nome incompleto.</b> Escreva nome e sobrenome.", "info");
    else if (/nascimento/.test(e.codigo || "")) toast("<b>Data de nascimento inválida.</b> Confira o ano.", "info");
    else if (/tempo/.test(e.codigo || "")) toast("<b>Tempo fora do padrão</b> para essa categoria. Confira no monitor.", "info");
    else toast("<b>Sem conexão com o banco.</b> Confira a internet e tente de novo.", "info");
  }

  function renderGate() {
    pin = "";
    if (profSel >= PROFS.length) profSel = 0;
    $("#pf").innerHTML =
      '<div class="gate rise" style="--d:3" id="gate">' +
      '<div class="gate__lock">' + ic("lock") + "</div>" +
      "<h2>Entrar com PIN</h2>" +
      '<p class="card__hint">' + (DEMO ? "Demonstração: qualquer PIN de 4 dígitos entra." : PROFS.length ? "Escolha o seu nome e digite o seu PIN." : "Nenhum professor cadastrado ainda.") + "</p>" +
      '<div class="profsel" role="radiogroup" aria-label="Professor">' +
      PROFS.map((p, i) => { const u = UMAP[p.u]; return '<button type="button" class="profopt" role="radio" aria-checked="' + (i === profSel) + '" data-p="' + i + '" style="--u:' + u.cor + '">' +
        '<span class="avatar" style="--u:' + u.cor + '">' + iniciais(p.nome) + "</span><span><b>" + esc(DEMO ? curto(p.nome) : p.nome) + "</b><small>" + esc(u.nome) + "</small></span></button>"; }).join("") +
      "</div>" +
      '<div class="dots" id="dots" role="img" aria-label="0 de 4 dígitos"><i></i><i></i><i></i><i></i></div>' +
      '<div class="keypad" id="keypad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<button type="button" class="key" data-k="' + n + '">' + n + "</button>").join("") +
      '<button type="button" class="key key--muted" data-k="c">Limpar</button><button type="button" class="key" data-k="0">0</button>' +
      '<button type="button" class="key key--go" data-k="ok">Entrar</button></div>' +
      '<p class="msg" id="pinmsg" role="status"></p></div>';
  }

  function teclar(k) {
    const gate = $("#gate");
    if (!gate || gate.classList.contains("is-ok")) return;
    const btn = $('.key[data-k="' + k + '"]');
    if (btn) { btn.classList.add("is-press"); setTimeout(() => btn.classList.remove("is-press"), 110); }
    if (k === "c") pin = "";
    else if (k === "back") pin = pin.slice(0, -1);
    else if (k === "ok") return entrar();
    else if (pin.length < 4) pin += k;
    $$("#dots i").forEach((d, i) => d.classList.toggle("on", i < pin.length));
    $("#dots").setAttribute("aria-label", pin.length + " de 4 dígitos");
    $("#pinmsg").textContent = ""; $("#pinmsg").className = "msg";
    if (pin.length === 4) setTimeout(entrar, 160);
  }
  function entrar() {
    const dots = $("#dots");
    if (pin.length < 4) {
      dots.classList.remove("is-err"); void dots.offsetWidth; dots.classList.add("is-err");
      $("#pinmsg").className = "msg msg--no"; $("#pinmsg").textContent = "Digite os 4 dígitos do seu PIN.";
      return;
    }
    const ok = (s) => {
      $("#gate").classList.add("is-ok");
      $("#pinmsg").className = "msg msg--ok"; $("#pinmsg").textContent = "PIN aceito · abrindo sessão…";
      setTimeout(() => {
        sessao = s; sessaoDesde = new Date();
        try { sessionStorage.setItem(CHAVE_SESSAO, DEMO ? String(s) : JSON.stringify(s)); } catch (e) {}
        renderProfessor();
      }, REDUZ ? 0 : 520);
    };
    const nao = (txt) => {
      pin = ""; $$("#dots i").forEach((d) => d.classList.remove("on"));
      dots.classList.remove("is-err"); void dots.offsetWidth; dots.classList.add("is-err");
      $("#pinmsg").className = "msg msg--no"; $("#pinmsg").textContent = txt;
    };
    if (DEMO) return ok(profSel);
    const p = PROFS[profSel];
    if (!p) return nao("Escolha o seu nome acima.");
    $("#gate").classList.add("is-ok"); // trava o teclado enquanto o banco confere
    rpc("entrar", { p_professor: p.id, p_pin: pin }).then((r) => {
      $("#gate").classList.remove("is-ok");
      if (r && r.token) return ok(r);
      nao(r && r.restam > 0 ? "PIN errado. Mais " + r.restam + " tentativa" + (r.restam === 1 ? "" : "s") + " antes de bloquear por 15 min." : "PIN errado. Bloqueado por 15 minutos.");
    }, (e) => {
      $("#gate").classList.remove("is-ok");
      const m = /bloqueado:(\d+)/.exec(e.codigo || "");
      nao(m ? "Muitas tentativas erradas. Tente de novo em " + m[1] + " min." : "Sem conexão com o banco. Confira a internet.");
    });
  }

  // { prof, nome (da unidade), cor } — o mesmo formato nas duas versões
  const profAtual = () => {
    if (DEMO) return UNIDADES[sessao];
    const u = UMAP[uniDe(sessao.u)] || UNIDADES[0];
    return { prof: sessao.nome, nome: u.nome, cor: u.cor, sigla: u.sigla };
  };
  const idadeDe = (nasc) => { const n = new Date(nasc + "T12:00:00"), h = new Date(); let i = h.getFullYear() - n.getFullYear(); if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) i--; return i; };
  function opcoesAtletas(u, escolhido) {
    const lista = DEMO ? ATLETAS.map((a) => ({ id: a.id, nome: a.n, i: a.i, u: a.u })) : ATL_PROF.map((a) => ({ id: a.id, nome: a.nome, i: idadeDe(a.nasc), u: uniDe(a.u) }));
    return '<option value="">Escolha o atleta…</option>' + (DEMO ? "" : '<option value="__novo">＋ Cadastrar atleta novo</option>') +
      UNIDADES.slice().sort((x, y) => (x.nome === u.nome ? -1 : y.nome === u.nome ? 1 : 0)).map((un) => {
        const doa = lista.filter((a) => a.u === un.nome).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
        return doa.length ? '<optgroup label="' + esc(un.nome) + '">' + doa.map((a) => '<option value="' + a.id + '"' + (a.id === escolhido ? " selected" : "") + ">" + esc(a.nome) + " · " + a.i + " anos</option>").join("") + "</optgroup>" : "";
      }).join("");
  }
  function formNovoAtleta(u) {
    const max = new Date(Date.now() - 8 * 365.25 * DIA).toISOString().slice(0, 10);
    return '<div class="novo" id="novo" hidden>' +
      '<div class="field"><label class="eyebrow" for="n-nome">Nome completo</label><input class="input" id="n-nome" autocomplete="off" placeholder="Nome e sobrenome" maxlength="80"></div>' +
      '<div class="field"><span class="eyebrow">Sexo</span><div class="seg" id="n-sexo" role="group" aria-label="Sexo"><button type="button" data-s="M" aria-pressed="false">Masculino</button><button type="button" data-s="F" aria-pressed="false">Feminino</button></div></div>' +
      '<div class="field"><label class="eyebrow" for="n-nasc">Nascimento</label><input class="input" id="n-nasc" type="date" min="1920-01-01" max="' + max + '"></div>' +
      '<div class="field"' + (VARIAS_UNIDADES ? "" : " hidden") + '><label class="eyebrow" for="n-uni">Unidade</label><select class="input" id="n-uni">' +
      UNIDADES.map((x) => '<option value="' + x.sigla + '"' + (x.nome === u.nome ? " selected" : "") + ">" + esc(x.nome) + "</option>").join("") + "</select></div>" +
      '<p class="hint">No ranking aparece só o primeiro nome e a inicial do sobrenome.</p>' +
      '<div class="novo__acoes"><button type="button" class="btn btn--sm" id="n-salvar">' + ic("plus") + 'Cadastrar</button><button type="button" class="btn btn--ghost btn--sm" id="n-cancelar">Cancelar</button></div></div>';
  }

  function renderDash() {
    const u = profAtual();
    $("#pf").innerHTML =
      '<div class="dash__head rise" style="--u:' + u.cor + '"><span class="avatar avatar--lg" style="--u:' + u.cor + '">' + iniciais(u.prof) + "</span>" +
      '<div class="dash__who"><b>' + esc(u.prof) + "</b><span>" + selo(u.nome) + '<span class="live">Sessão aberta · ' + hora(sessaoDesde || new Date()) + "</span></span></div>" +
      '<div class="dash__actions">' + (DEMO ? '<button type="button" class="btn btn--ghost btn--sm" id="pf-reset">' + ic("reset") + "Restaurar demo</button>" : "") +
      '<button type="button" class="btn btn--ghost btn--sm" id="pf-sair">' + ic("logout") + "Sair</button></div></div>" +
      '<div class="kpis rise" style="--d:1" id="pf-kpis"></div>' +
      '<div class="dgrid">' +
      '<section class="card spot rise" style="--d:2"><div class="card__head"><div><h3>Lançar tempo</h3><p class="card__hint">Entra direto no ranking, assinado por você.</p></div></div>' +
      '<form class="launch" id="launch" autocomplete="off" novalidate>' +
      '<div class="field"><label class="eyebrow" for="l-atleta">Atleta</label><select class="input" id="l-atleta">' + opcoesAtletas(u) + "</select></div>" +
      (DEMO ? "" : formNovoAtleta(u)) +
      '<div class="field"><span class="eyebrow">Categoria</span><div class="seg seg--lg" id="l-dist" role="group" aria-label="Categoria">' +
      DISTS.map((d) => '<button type="button" data-d="' + d + '" aria-pressed="' + (d === lDist) + '">' + distLbl(d) + "</button>").join("") + "</div></div>" +
      '<div class="field"><label class="eyebrow" for="l-tempo">Tempo final</label><div class="timebox">' +
      '<input class="input input--time" id="l-tempo" inputmode="decimal" placeholder="' + exemplo(lDist) + '" aria-describedby="l-hint">' +
      '<div class="timebox__aux"><span>Split <b id="l-split">—</b></span><span>Watts <b id="l-watts">—</b></span></div></div>' +
      '<p class="hint" id="l-hint">Formato m:ss.d — do jeito que aparece no monitor do ergômetro.</p></div>' +
      '<div class="preview" id="l-prev">Escolha o atleta e digite o tempo para ver onde ele entra.</div>' +
      '<button class="btn btn--block" type="submit" id="l-go" disabled>' + ic("check") + "Lançar e validar</button></form></section>" +
      (DEMO ? '<section class="card spot rise" style="--d:3"><div class="card__head"><div><h3>Fila de validação</h3><p class="card__hint">Tempos registrados no tablet da sala</p></div></div><div id="pf-queue"></div></section>'
        : '<section class="card spot rise" style="--d:3"><div class="card__head"><div><h3>Lançados hoje</h3><p class="card__hint">Lançou errado? Toque no X para tirar do ranking.</p></div></div><div id="pf-queue"></div></section>') +
      "</div>" +
      '<div class="stack"><section class="card rise" style="--d:4"><div class="card__head"><div><h3>Registro de lançamentos</h3><p class="card__hint">Quem lançou, o quê e quando — nada some daqui.</p></div></div><ol class="log" id="pf-log"></ol></section></div>';
    renderKpis(); renderFila(); renderLog();
  }

  const lancadosHoje = () => SEED.filter((t) => t.d >= HOJE).sort((x, y) => y.d - x.d);
  function renderKpis() {
    const box = $("#pf-kpis");
    if (!box) return;
    if (!DEMO) {
      const hoje = lancadosHoje(), ativos = new Set(SEED.map((t) => t.a)).size;
      // tempo de hoje que é, agora, o recorde da categoria do atleta
      const recs = hoje.filter((t) => {
        const a = AMAP[t.a], fx = faixaDe(a), r = fx && classificar({ s: a.s, faixa: fx.id, dist: t.dist })[0];
        return r && r.a.id === t.a && r.t === t.t;
      }).length;
      box.innerHTML =
        '<div class="kpi kpi--accent"><span>Lançados hoje</span><b data-count="' + hoje.length + '">' + hoje.length + "</b></div>" +
        '<div class="kpi kpi--brass"><span>Recordes de hoje</span><b data-count="' + recs + '">' + recs + "</b></div>" +
        '<div class="kpi"><span>Atletas cadastrados</span><b data-count="' + ATLETAS.length + '">' + ATLETAS.length + "</b></div>" +
        '<div class="kpi"><span>Atletas no ranking</span><b data-count="' + ativos + '">' + ativos + "</b></div>";
      contar(box);
      return;
    }
    const hojeVal = state.added.filter((x) => x.status === "validado" && new Date(x.d) >= HOJE).length;
    const fila = state.added.filter((x) => x.status === "pendente").length;
    const recs = state.log.filter((x) => x.rec && new Date(x.d) >= HOJE).length;
    const ativos = new Set(testes().map((t) => t.a)).size;
    box.innerHTML =
      '<div class="kpi kpi--accent"><span>Validados hoje</span><b data-count="' + hojeVal + '">' + hojeVal + "</b></div>" +
      '<div class="kpi"><span>Na fila</span><b data-count="' + fila + '">' + fila + "</b></div>" +
      '<div class="kpi kpi--brass"><span>Recordes hoje</span><b data-count="' + recs + '">' + recs + "</b></div>" +
      '<div class="kpi"><span>Atletas no ranking</span><b data-count="' + ativos + '">' + ativos + "</b></div>";
    contar(box);
  }

  function renderFila() {
    const box = $("#pf-queue");
    if (!box) return;
    if (!DEMO) {
      const hoje = lancadosHoje();
      box.innerHTML = !hoje.length ? '<div class="qempty"><b>Nada lançado hoje</b>Os tempos que você lançar aparecem aqui.</div>' :
        '<div class="queue">' + hoje.map((x, i) => {
          const a = AMAP[x.a], nome = nomeProf(x.a);
          return '<div class="qitem" style="--u:' + UMAP[a.u].cor + ";--i:" + Math.min(i, 12) + '" data-id="' + x.id + '"><div><b>' + esc(nome) + "</b><span>" + distLbl(x.dist) + " · " + esc(curto(x.prof || "")) + " · " + hora(x.d) + "</span></div>" +
            '<span class="t">' + fmt(x.t) + "</span>" +
            '<div class="qitem__act"><button type="button" class="ibtn ibtn--no" data-tirar="' + x.bid + '" aria-label="Tirar o tempo de ' + esc(nome) + ' do ranking" title="Tirar do ranking">' + ic("x") + "</button></div></div>";
        }).join("") + "</div>";
      return;
    }
    const fila = state.added.filter((x) => x.status === "pendente").sort((x, y) => new Date(y.d) - new Date(x.d));
    if (!fila.length) {
      box.innerHTML = '<div class="qempty"><b>Fila zerada</b>Novos tempos do tablet da sala aparecem aqui.</div>' +
        '<div class="queue__foot"><button type="button" class="btn btn--ghost btn--sm" id="pf-sim">' + ic("tablet") + "Simular tempo do tablet</button></div>";
      return;
    }
    box.innerHTML = '<div class="queue">' + fila.map((x, i) => {
      const a = AMAP[x.a];
      const origem = /^Tablet/.test(x.via) ? "Tablet " + UMAP[a.u].sigla : esc(x.via);
      return '<div class="qitem" style="--u:' + UMAP[a.u].cor + ";--i:" + i + '" data-id="' + x.id + '"><div><b>' + esc(a.n) + "</b><span>" + distLbl(x.dist) + " · " + origem + " · " + quando(new Date(x.d)) + "</span></div>" +
        '<span class="t">' + fmt(x.t) + "</span>" +
        '<div class="qitem__act"><button type="button" class="ibtn ibtn--ok" data-ok="' + x.id + '" aria-label="Validar ' + esc(a.n) + '" title="Validar">' + ic("check") + "</button>" +
        '<button type="button" class="ibtn ibtn--no" data-no="' + x.id + '" aria-label="Recusar ' + esc(a.n) + '" title="Recusar">' + ic("x") + "</button></div></div>";
    }).join("") + "</div>" +
      '<div class="queue__foot"><button type="button" class="btn btn--sm" id="pf-all">' + ic("check") + "Validar os " + fila.length + '</button><button type="button" class="btn btn--ghost btn--sm" id="pf-sim">' + ic("tablet") + "Simular tablet</button></div>";
  }

  function renderLog() {
    const box = $("#pf-log");
    if (!box) return;
    if (!DEMO) {
      rpc("registro", { p_token: sessao.token }).then((itens) => {
        if (!$("#pf-log")) return;
        itens = itens || [];
        const nomes = {}; ATL_PROF.forEach((a) => (nomes[a.id] = a.nome));
        box.innerHTML = !itens.length ? '<li class="log__vazio"><p>Nenhum lançamento ainda.</p></li>' : itens.map((x, i) => {
          const a = AMAP[x.a], d = new Date(x.quando), tirou = x.acao === "removeu";
          const quem = a ? (x.status === "validado" ? linkAtleta(a, nomes[x.a] || a.n) : esc(nomes[x.a] || a.n)) : "atleta removido";
          return '<li style="--u:' + (tirou ? "var(--danger)" : a ? UMAP[a.u].cor : "var(--muted)") + ";--i:" + Math.min(i, 12) + '"><time>' + (d >= HOJE ? "hoje<br>" + hora(d) : dd(d.getDate()) + "/" + dd(d.getMonth() + 1) + "<br>" + hora(d)) + "</time>" +
            "<p><b>" + esc(curto(x.prof)) + "</b> " + (tirou ? "tirou do ranking" : "lançou") + ' <span class="mono">' + fmt(+x.t) + "</span> de " + quem + " · " + distLbl(x.dist) +
            (!tirou && x.status === "removido" ? '<span class="tag tag--muted">Tirado</span>' : "") + "</p></li>";
        }).join("");
      }, erroDoBanco);
      return;
    }
    const semeado = SEED.slice().sort((x, y) => y.d - x.d).slice(0, 8)
      .map((t) => ({ d: t.d.toISOString(), prof: t.prof, acao: "validou", a: t.a, dist: t.dist, t: t.t }));
    const itens = state.log.concat(semeado).sort((x, y) => new Date(y.d) - new Date(x.d)).slice(0, 14);
    box.innerHTML = itens.map((x, i) => {
      const a = AMAP[x.a], d = new Date(x.d);
      return '<li style="--u:' + (x.acao === "recusou" ? "var(--danger)" : x.rec ? "var(--brass)" : UMAP[a.u].cor) + ";--i:" + i + '"><time>' + (d >= HOJE ? "hoje<br>" + hora(d) : dd(d.getDate()) + "/" + dd(d.getMonth() + 1) + "<br>" + hora(d)) + "</time>" +
        "<p><b>" + esc(curto(x.prof)) + "</b> " + x.acao + ' <span class="mono">' + fmt(x.t) + "</span> de " + linkAtleta(a) + " · " + distLbl(x.dist) +
        (x.rec ? '<span class="tag tag--rec">Recorde</span>' : x.pr ? '<span class="tag tag--pr">PR</span>' : "") + "</p></li>";
    }).join("");
  }

  function atualizarPreview() {
    const prev = $("#l-prev"), go = $("#l-go"), inp = $("#l-tempo");
    if (!prev) return;
    const id = $("#l-atleta").value === "__novo" ? "" : $("#l-atleta").value, raw = inp.value.trim(), t = parseTempo(raw);
    const lim = { 500: [70, 240], 1000: [150, 480], [BT]: [40, 600] }[lDist];
    const ok = t != null && t >= lim[0] && t <= lim[1];
    inp.classList.toggle("is-bad", !!raw && !ok);
    $("#l-split").textContent = ok && lDist !== BT ? split(t, lDist) : "—";
    $("#l-watts").textContent = ok && lDist !== BT ? watts(t, lDist) + " W" : "—";
    go.disabled = true;
    prev.className = "preview";
    if (!raw) { prev.textContent = "Escolha o atleta e digite o tempo para ver onde ele entra."; return; }
    if (!ok) { prev.className = "preview preview--bad"; prev.textContent = "Tempo fora do padrão para " + distLbl(lDist) + ". Exemplo: " + exemplo(lDist) + "."; return; }
    if (!id) { prev.textContent = "Agora escolha o atleta para simular a posição."; return; }
    const ev = avaliar(id, lDist, t);
    go.disabled = false;
    prev.className = "preview preview--live" + (ev.recorde ? " preview--rec" : "");
    const cat = (ev.a.s === "M" ? "Masculino" : "Feminino") + " · " + ev.fx.label + " · " + distLbl(lDist);
    prev.innerHTML =
      (ev.recorde ? '<div class="prev__rec">' + ic("trophy") + "<div>Novo recorde da casa<small>" + (ev.destronado ? "Destrona " + esc(ev.destronado.a.n) + " (" + fmt(ev.destronado.t) + ")" : "Primeiro tempo da categoria") + "</small></div></div>" : "") +
      '<div class="prev__pos"><b>' + ev.pos + "º</b><span>de " + ev.total + " · " + cat + "</span></div>" +
      '<div class="prev__tags">' +
      (ev.primeira ? '<span class="tag tag--pr">Primeiro tempo nessa categoria</span>' :
        ev.pr ? '<span class="tag tag--pr">Recorde pessoal −' + (ev.pb - t).toFixed(1) + "s</span>" :
          '<span class="tag tag--muted">Recorde pessoal segue ' + fmt(ev.pb) + "</span>") + "</div>";
  }

  // o card é montado na hora do toque (o tempo já está validado e tem data e professor)
  const cartoesPendentes = {};
  let nCartao = 0;
  function linkCartao(fazer) {
    const k = "c" + ++nCartao;
    cartoesPendentes[k] = fazer;
    return ' · <a href="#" data-cartao="' + k + '">Compartilhar o card</a>';
  }
  const catAtleta = (a, dist) => distLbl(dist) + " · " + SEXOS[a.s] + " · " + faixaDe(a).label;

  function celebrar(ev, nome) {
    const card = (ev.recorde || ev.pr) ? linkCartao(() => cartaoDeTempo(ev.a.id, ev.dist, ev.t, {
      tipo: ev.recorde ? "casa" : "pessoal", cat: catAtleta(ev.a, ev.dist),
      destaque: ev.recorde ? (ev.destronado ? "Superou " + ev.destronado.a.n + " (" + fmt(ev.destronado.t) + ")" : "Primeiro recorde da categoria")
        : "−" + (ev.pb - ev.t).toFixed(1) + "s no próprio recorde · " + ev.pos + "º na categoria" })) : "";
    const link = rankLink(ev.a.s, ev.fx.id, ev.dist, "Ver no ranking →") + card;
    if (ev.recorde) {
      confete();
      toast("<b>Recorde da casa caiu!</b> " + esc(nome) + " fez <b>" + fmt(ev.t) + "</b> no " + distLbl(ev.dist) + " (" + ev.fx.label + ")." +
        (ev.destronado ? " Destronou " + esc(ev.destronado.a.n) + " (" + fmt(ev.destronado.t) + ")." : "") + "<br>" + link, "rec");
    } else if (ev.pr) {
      toast("<b>Recorde pessoal!</b> " + esc(nome) + ": " + fmt(ev.t) + " no " + distLbl(ev.dist) + " (−" + (ev.pb - ev.t).toFixed(1) + "s). Agora " + ev.pos + "º na faixa.<br>" + link, "pr");
    } else {
      toast("<b>Tempo validado.</b> " + esc(nome) + " · " + fmt(ev.t) + " no " + distLbl(ev.dist) + " — " + ev.pos + "º na faixa.<br>" + link);
    }
  }

  function validar(id, quieto) {
    const x = state.added.find((y) => y.id === id && y.status === "pendente");
    if (!x) return null;
    const ev = avaliar(x.a, x.dist, x.t, x.id);
    x.status = "validado"; x.by = profAtual().prof;
    state.log.push({ d: new Date().toISOString(), prof: x.by, acao: "validou", a: x.a, dist: x.dist, t: x.t, rec: ev.recorde, pr: ev.pr });
    mudou();
    if (!quieto) celebrar(ev, nomeProf(x.a));
    return ev;
  }

  function sumir(id, depois) {
    const el = $('.qitem[data-id="' + id + '"]');
    if (!el || REDUZ) return depois();
    el.classList.add("is-out");
    setTimeout(depois, 300);
  }

  function simularTablet() {
    const elegiveis = ATLETAS.filter((a) => a.b != null), a = elegiveis[(Math.random() * elegiveis.length) | 0];
    const dist = [500, 500, 1000, BT][(Math.random() * 4) | 0];
    const meus = testes().filter((t) => t.a === a.id && t.dist === dist).map((t) => t.t);
    const pb = meus.length ? Math.min.apply(null, meus) : base(a.b, dist);
    state.n = (state.n || 0) + 1;
    state.added.push({ id: "t" + Date.now(), a: a.id, dist, t: r1(pb * (1 + (Math.random() * 0.03 - 0.009))), d: new Date().toISOString(), via: "Tablet · " + a.u, status: "pendente" });
    mudou(); renderFila(); renderKpis();
    toast("<b>Novo tempo no tablet.</b> " + esc(a.n) + " · " + distLbl(dist) + " — aguardando validação.", "info");
  }

  // modo real: o tempo vai para o banco; a comemoração usa a posição calculada antes de entrar
  function lancarNoBanco(id, t) {
    const go = $("#l-go"), dist = lDist, evl = avaliar(id, dist, t);
    go.disabled = true;
    rpc("lancar_tempo", { p_token: sessao.token, p_atleta: id, p_dist: dist, p_t: t }).then((r) => {
      SEED.push({ id: "b" + r.id, bid: r.id, a: r.a, dist: r.dist, t: +r.t, d: new Date(r.d), prof: r.prof, via: "" });
      _testes = null;
      celebrar(evl, nomeProf(id));
      $("#l-tempo").value = "";
      atualizarPreview(); renderKpis(); renderFila(); renderLog();
      $("#l-tempo").focus();
      carregarDados().catch(() => {});
    }, (e) => { erroDoBanco(e); atualizarPreview(); });
  }
  async function cadastrarAtleta(btn) {
    const nome = $("#n-nome").value.trim().replace(/\s+/g, " "), sx = $('#n-sexo [aria-pressed="true"]'), nasc = $("#n-nasc").value, uni = $("#n-uni").value;
    if (nome.split(" ").length < 2) { toast("<b>Escreva nome e sobrenome.</b>", "info"); $("#n-nome").focus(); return; }
    if (!sx) { toast("<b>Escolha o sexo</b> (define a categoria do ranking).", "info"); return; }
    if (!nasc) { toast("<b>Falta a data de nascimento</b> (define a faixa de idade).", "info"); $("#n-nasc").focus(); return; }
    // nome parecido já cadastrado? confirma antes de criar outro
    const igual = ATL_PROF.find((a) => normal(a.nome) === normal(nome));
    if (igual && !confirm("Já existe " + igual.nome + " (" + idadeDe(igual.nasc) + " anos). Cadastrar outra pessoa com o mesmo nome?")) return;
    btn.disabled = true;
    try {
      const r = await rpc("cadastrar_atleta", { p_token: sessao.token, p_nome: nome, p_sexo: sx.dataset.s, p_nasc: nasc, p_unidade: uni });
      ATL_PROF.push({ id: r.id, nome: r.nome, nasc: r.nasc, s: r.s, u: r.u });
      const a = { id: r.id, n: r.n, s: r.s, i: r.i, u: uniDe(r.u) };
      ATLETAS.push(a); AMAP[a.id] = a; _testes = null;
      $("#l-atleta").innerHTML = opcoesAtletas(profAtual(), r.id);
      $("#novo").hidden = true;
      ["n-nome", "n-nasc"].forEach((k) => ($("#" + k).value = ""));
      $$("#n-sexo button").forEach((x) => x.setAttribute("aria-pressed", "false"));
      preencherSeletorAtleta(); renderKpis(); atualizarPreview();
      toast("<b>" + esc(r.nome) + " cadastrado.</b> Agora é só lançar o tempo.");
      $("#l-tempo").focus();
      carregarDados().catch(() => {});
    } catch (e) { erroDoBanco(e); }
    btn.disabled = false;
  }

  function ligarProfessor() {
    const pf = $("#pf");
    pf.addEventListener("click", (ev) => {
      const t = ev.target;
      const opt = t.closest(".profopt");
      if (opt) {
        profSel = +opt.dataset.p; $$(".profopt").forEach((o) => o.setAttribute("aria-checked", String(o === opt)));
        // no celular o teclado fica abaixo da lista de nomes: depois de escolher, ele sobe para a vista
        const kp = $("#keypad"), r = kp && kp.getBoundingClientRect();
        if (r && innerWidth <= 860 && r.bottom > innerHeight - 96) kp.scrollIntoView({ block: "end", behavior: REDUZ ? "auto" : "smooth" });
        return;
      }
      const key = t.closest(".key");
      if (key) return teclar(key.dataset.k);
      if (t.closest("#pf-sair")) {
        if (!DEMO && sessao) rpc("sair", { p_token: sessao.token }).catch(() => {});
        sessao = null; ATL_PROF = []; try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) {}
        renderGate(); return;
      }
      // ---- modo real: cadastrar atleta, tirar tempo lançado errado ----
      const sx = t.closest("#n-sexo button[data-s]");
      if (sx) { $$("#n-sexo button").forEach((x) => x.setAttribute("aria-pressed", String(x === sx))); return; }
      if (t.closest("#n-cancelar")) { $("#novo").hidden = true; $("#l-atleta").value = ""; atualizarPreview(); return; }
      if (t.closest("#n-salvar")) return cadastrarAtleta(t.closest("#n-salvar"));
      const tirar = t.closest("[data-tirar]");
      if (tirar) {
        const bid = +tirar.dataset.tirar, x = SEED.find((y) => y.bid === bid);
        if (!x || !confirm("Tirar " + fmt(x.t) + " (" + distLbl(x.dist) + ") de " + nomeProf(x.a) + " do ranking?\nO lançamento continua no registro.")) return;
        tirar.disabled = true;
        rpc("remover_tempo", { p_token: sessao.token, p_id: bid }).then(() => {
          SEED.splice(SEED.indexOf(x), 1); _testes = null;
          sumir(x.id, () => { renderFila(); renderKpis(); renderLog(); atualizarPreview(); });
          toast("<b>Tempo tirado do ranking.</b> " + esc(nomeProf(x.a)) + " · " + fmt(x.t) + " — fica no registro.", "info");
          carregarDados().catch(() => {});
        }, (e) => { tirar.disabled = false; erroDoBanco(e); });
        return;
      }
      if (t.closest("#pf-reset")) {
        state = estadoInicial(); mudou(); renderDash();
        toast("<b>Demonstração restaurada.</b> A fila voltou com 3 tempos do tablet.", "info"); return;
      }
      if (t.closest("#pf-sim")) return simularTablet();
      const okb = t.closest("[data-ok]");
      if (okb) { const id = okb.dataset.ok; return sumir(id, () => { validar(id); renderFila(); renderKpis(); renderLog(); atualizarPreview(); }); }
      const nob = t.closest("[data-no]");
      if (nob) {
        const id = nob.dataset.no, x = state.added.find((y) => y.id === id);
        return sumir(id, () => {
          x.status = "recusado"; x.by = profAtual().prof;
          state.log.push({ d: new Date().toISOString(), prof: x.by, acao: "recusou", a: x.a, dist: x.dist, t: x.t });
          mudou(); renderFila(); renderKpis(); renderLog();
          toast("<b>Tempo recusado.</b> " + esc(AMAP[x.a].n) + " · " + fmt(x.t) + " não entra no ranking, mas fica no registro.", "info");
        });
      }
      if (t.closest("#pf-all")) {
        const ids = state.added.filter((x) => x.status === "pendente").map((x) => x.id);
        let rec = null, n = 0;
        ids.forEach((id) => { const ev = validar(id, true); if (ev) { n++; if (ev.recorde && !rec) rec = ev; } });
        renderFila(); renderKpis(); renderLog(); atualizarPreview();
        if (rec) celebrar(rec, rec.a.n);
        toast("<b>" + n + " tempo" + (n === 1 ? "" : "s") + " validado" + (n === 1 ? "" : "s") + ".</b> O ranking já foi atualizado.");
        return;
      }
      const db = t.closest("#l-dist button[data-d]");
      if (db) {
        lDist = +db.dataset.d;
        $$("#l-dist button").forEach((x) => x.setAttribute("aria-pressed", String(x === db)));
        $("#l-tempo").placeholder = exemplo(lDist);
        atualizarPreview();
      }
    });
    pf.addEventListener("input", (ev) => { if (ev.target.id === "l-tempo") atualizarPreview(); });
    pf.addEventListener("change", (ev) => {
      if (ev.target.id !== "l-atleta") return;
      const novo = $("#novo");
      if (novo) { novo.hidden = ev.target.value !== "__novo"; if (!novo.hidden) $("#n-nome").focus(); }
      atualizarPreview();
    });
    pf.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const id = $("#l-atleta").value, t = parseTempo($("#l-tempo").value);
      if (!id || id === "__novo" || t == null || $("#l-go").disabled) return;
      if (!DEMO) return lancarNoBanco(id, t);
      const evl = avaliar(id, lDist, t), prof = profAtual().prof;
      state.n = (state.n || 0) + 1;
      const nid = "n" + Date.now();
      state.added.push({ id: nid, a: id, dist: lDist, t, d: new Date().toISOString(), via: "Lançado pelo professor", status: "validado", by: prof });
      state.log.push({ d: new Date().toISOString(), prof, acao: "lançou", a: id, dist: lDist, t, rec: evl.recorde, pr: evl.pr });
      mudou();
      celebrar(evl, nomeProf(id));
      $("#l-tempo").value = "";
      atualizarPreview(); renderKpis(); renderLog();
      $("#l-tempo").focus();
    });
    document.addEventListener("keydown", (ev) => {
      if (rotaAtual !== "professor" || sessao != null || !$("#gate")) return;
      if (ev.target.closest && ev.target.closest("input,select,textarea")) return;
      if (/^[0-9]$/.test(ev.key)) { teclar(ev.key); ev.preventDefault(); }
      else if (ev.key === "Backspace") { teclar("back"); ev.preventDefault(); }
      else if (ev.key === "Enter") { teclar("ok"); ev.preventDefault(); }
    });
  }

  /* ============================================================ MODO TV (telão)
     Mostra a categoria que estava filtrada ao clicar em TV: GAME + categoria e o
     1º ao 5º colocado, grande para ver de longe. Pode trocar de categoria sozinho. */
  let tvCat = null, tvTimer = 0, tvOcioso = 0;
  const TV_INTERVALO = 12000;

  function renderTV() {
    lerFiltros();
    if (!tvCat) tvCat = { s: F.s, faixa: F.faixa, dist: F.dist };
    const categoria = classificar({ s: tvCat.s, faixa: tvCat.faixa, dist: tvCat.dist });
    const lista = (F.uni === "__all" ? categoria : categoria.filter((r) => r.a.u === F.uni)).slice(0, TOP);
    // ao lado do GAME, a categoria do jeito do ranking oficial
    const cs = categoriasTV(), pos = cs.findIndex((c) => c.s === tvCat.s && c.faixa === tvCat.faixa && c.dist === tvCat.dist);
    $("#tv-per").textContent = "Classificação geral" + (tvTimer && pos >= 0 ? " · " + (pos + 1) + " de " + cs.length : "");
    $("#tv-cat").innerHTML = rotuloCategoria(tvCat.s, tvCat.faixa, tvCat.dist, F.uni)
      .map((p) => '<span class="nw">' + esc(p) + "</span>").join(" · ");
    // barrinha que enche até a próxima troca (recomeça a cada categoria)
    const tempo = $("#tv-tempo");
    tempo.classList.toggle("is-on", !!tvTimer);
    tempo.innerHTML = '<i style="animation-duration:' + TV_INTERVALO + 'ms"></i>';
    // as mesmas raias do ranking, do 1º ao 5º
    $("#tv-lanes").innerHTML = lista.length
      ? lista.map((r, i) => raiaHTML(r, i, lista[0].t, i === 0 && r === categoria[0], true, tvCat.s === "T")).join("")
      : '<div class="empty"><b>Nenhum tempo nessa categoria ainda</b>Assim que o professor validar um tempo, ele aparece aqui.</div>';
    ajustarTV();
  }
  // o palco é desenhado no tamanho do desktop e ampliado até ocupar a TV inteira
  function ajustarTV() {
    const palco = $("#tv-palco"), view = $(".view--tv");
    if (rotaAtual !== "tv" || !palco) return;
    palco.style.zoom = "1";
    const cs = getComputedStyle(view);
    const w = view.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = view.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const z = Math.min(w / palco.offsetWidth, h / palco.offsetHeight);
    palco.style.zoom = Math.max(0.2, z).toFixed(3);
  }

  // ordem pedida pelo cliente: masculino 500m subindo a idade, depois 1.000m e best time; feminino igual;
  // por fim o geral (todos juntos, sem filtro) em cada categoria. Só entra categoria que tem alguém.
  function categoriasTV() {
    const out = [];
    const tem = (c) => classificar({ s: c.s, faixa: c.faixa, dist: c.dist }).some((r) => F.uni === "__all" || r.a.u === F.uni);
    ["M", "F"].forEach((s) => DISTS.forEach((dist) => FAIXAS.forEach((f) => {
      const c = { s, faixa: f.id, dist };
      if (tem(c)) out.push(c);
    })));
    DISTS.forEach((dist) => { const c = { s: "T", faixa: "todas", dist }; if (tem(c)) out.push(c); });
    return out;
  }
  function proximaCategoriaTV() {
    const cs = categoriasTV();
    if (!cs.length) return;
    const i = cs.findIndex((c) => c.s === tvCat.s && c.faixa === tvCat.faixa && c.dist === tvCat.dist);
    tvCat = cs[(i + 1) % cs.length];
    renderTV();
  }
  function rodizioTV(ligar) {
    clearInterval(tvTimer); tvTimer = 0;
    if (ligar) tvTimer = setInterval(proximaCategoriaTV, TV_INTERVALO);
    $("#tv-rodizio").setAttribute("aria-pressed", String(!!ligar));
    $("#tv-rodizio").textContent = ligar ? "Pausar troca automática" : "Retomar troca automática";
  }
  function sairTV() {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    location.hash = "#/ranking";
  }
  // os botões da TV somem quando o mouse fica parado (tela limpa no telão)
  function acordarTV() {
    document.body.classList.remove("tv-ocioso");
    clearTimeout(tvOcioso);
    if (rotaAtual === "tv") tvOcioso = setTimeout(() => document.body.classList.add("tv-ocioso"), 2500);
  }

  function ligarTV() {
    $("#tv-btn").addEventListener("click", () => {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
    });
    $("#tv-sair").addEventListener("click", sairTV);
    $("#tv-rodizio").addEventListener("click", () => { rodizioTV(!tvTimer); renderTV(); });
    // mexer o mouse ou tocar na tela (TV/tablet com toque) traz os botões de volta
    ["pointermove", "pointerdown"].forEach((ev) => document.addEventListener(ev, () => { if (rotaAtual === "tv") acordarTV(); }, { passive: true }));
    window.addEventListener("resize", ajustarTV);
    document.addEventListener("fullscreenchange", () => setTimeout(ajustarTV, 60));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustarTV);
    document.addEventListener("keydown", (e) => {
      if (rotaAtual !== "tv") return;
      acordarTV();
      if (e.key === "Escape" && !document.fullscreenElement) sairTV();
    });
    // professor validou um tempo em outra aba deste navegador: telão e ranking atualizam sozinhos
    window.addEventListener("storage", (e) => {
      if (e.key !== CHAVE) return;
      state = carregar() || state; _testes = null;
      if (rotaAtual === "tv") renderTV();
      else if (rotaAtual === "ranking") renderRanking();
    });
  }

  /* ============================================================ ROTEADOR */
  const ROTAS = ["ranking", "progresso", "professor", "escopo", "tv"];
  const TITULOS = { ranking: "Ranking", progresso: "Meu progresso", professor: "Área do professor", escopo: "Escopo", tv: "TV" };
  let rotaAtual = null, primeiraVez = true;

  function lerRota() {
    const p = location.hash.replace(/^#\/?/, "").split("/");
    // Escopo é material de venda: só existe na demonstração
    // o telão é para a TV da academia: no app do celular não tem
    const ok = ROTAS.indexOf(p[0]) >= 0 && (DEMO || p[0] !== "escopo") && !(CAP && p[0] === "tv");
    return { r: ok ? p[0] : "ranking", param: p[1] ? decodeURIComponent(p[1]) : null };
  }
  function moverIndicador(instant) {
    const a = $('.nav a[aria-current="page"]'), ind = $("#nav-ind");
    if (!a || !ind || !a.offsetWidth) return;
    ind.classList.toggle("is-instant", !!instant);
    ind.style.width = a.offsetWidth + "px";
    ind.style.transform = "translateX(" + a.offsetLeft + "px)";
  }
  function navegar() {
    const { r, param } = lerRota();
    const trocou = r !== rotaAtual;
    // entrando ou saindo do modo TV
    if (r !== "tv" && rotaAtual === "tv") { rodizioTV(false); tvCat = null; document.body.classList.remove("tv-ocioso"); }
    document.body.classList.toggle("modo-tv", r === "tv");
    document.body.classList.toggle("na-area-prof", r === "professor"); // esconde o aviso de instalar ali
    rotaAtual = r;
    $$(".view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === r));
    $$("[data-route]").forEach((a) => (a.dataset.route === r ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    moverIndicador(primeiraVez);
    document.title = "Studio Remo Game · " + TITULOS[r];
    if (r === "ranking") renderRanking();
    else if (r === "progresso") renderProgresso(param);
    else if (r === "professor") renderProfessor();
    else if (r === "tv") { if (!tvTimer) rodizioTV(true); renderTV(); acordarTV(); }
    if (!primeiraVez && (trocou || r === "progresso")) window.scrollTo({ top: 0, behavior: "instant" });
    primeiraVez = false;
    if (r === "escopo") { revelar(); setTimeout(revelar, 350); }
    // o GAME de cada página é desenhado só quando ela aparece (o telão mede o palco depois)
    if (window.SRGLogo) SRGLogo.desenharTodos().then(() => { if (rotaAtual === "tv") ajustarTV(); });
  }

  function revelar() {
    if (rotaAtual !== "escopo") return;
    const lim = innerHeight * 0.88;
    $$(".reveal:not(.is-in)").forEach((el) => { if (el.getBoundingClientRect().top < lim) el.classList.add("is-in"); });
  }

  /* ---------- ligações globais ---------- */
  function ligarGlobais() {
    // brilho que segue o ponteiro nos cartões — só com mouse: no toque não aparece e só pesava na rolagem
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const el = e.target.closest && e.target.closest(".spot");
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    }, { passive: true });

    // card de recorde: abrir (aviso do professor, recordes da casa, meu progresso) e fechar
    document.addEventListener("click", (e) => {
      const t = e.target.closest && e.target.closest("[data-cartao],[data-cartao-rec],[data-cartao-pg],[data-fechar-cartao]");
      if (!t) return;
      e.preventDefault();
      if (t.hasAttribute("data-fechar-cartao")) return fecharCartao();
      if (t.dataset.cartao) { const f = cartoesPendentes[t.dataset.cartao]; if (f) abrirCartao(f()); return; }
      if (t.hasAttribute("data-cartao-rec")) {
        const cat = classificar({ s: F.s, faixa: F.faixa, dist: F.dist }), r = cat[0], seg = cat[1];
        if (!r) return;
        return abrirCartao(cartaoDeTempo(r.a.id, F.dist, r.t, { tipo: "casa",
          cat: [distLbl(F.dist)].concat(rotuloCategoria(F.s, F.faixa)).join(" · "),
          destaque: seg ? (seg.t - r.t).toFixed(1) + "s à frente de " + seg.a.n : "1º lugar da categoria" }));
      }
      const a = AMAP[t.dataset.cartaoPg], P = perfil(a), R = P.rk[500], seg = R.rk[1];
      abrirCartao(cartaoDeTempo(a.id, 500, P.best[500], R.i === 0
        ? { tipo: "casa", cat: catAtleta(a, 500), destaque: seg ? (seg.t - R.rk[0].t).toFixed(1) + "s à frente de " + seg.a.n : "1º lugar da categoria" }
        : { tipo: "pessoal", cat: catAtleta(a, 500), destaque: R.i + 1 + "º de " + R.rk.length + " na categoria" + (P.evo > 0 ? " · −" + P.evo.toFixed(1) + "s desde o primeiro teste" : "") }));
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#cartao").hidden) fecharCartao(); });

    // atalhos "ver no ranking" com a categoria já filtrada
    document.addEventListener("click", (e) => {
      const el = e.target.closest && e.target.closest("[data-rank]");
      if (!el) return;
      e.preventDefault();
      const [s, faixa, dist] = el.dataset.rank.split("|");
      aplicarFiltros({ s, faixa, dist: +dist, uni: "__all" });
      if (rotaAtual === "ranking") { renderRanking(); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else location.hash = "#/ranking";
    });

    $("#theme").addEventListener("click", () => {
      let cur = document.documentElement.getAttribute("data-theme");
      if (!cur) cur = "dark"; // preto é o padrão, independente do sistema
      const nx = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", nx);
      try { localStorage.setItem("srg-theme", nx); } catch (e) {}
    });

    // escopo: revela passos e regras quando entram na tela
    window.addEventListener("scroll", revelar, { passive: true });
    // virou celular ↔ desktop (girar o aparelho, redimensionar): troca lista ↔ raias
    function trocouTamanho() {
      posicionarFiltros();
      if (rotaAtual === "ranking" && rankingNoCelular !== CELULAR.matches) renderRanking();
    }
    window.addEventListener("resize", () => { moverIndicador(true); revelar(); trocouTamanho(); });
    CELULAR.addEventListener("change", trocouTamanho);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moverIndicador(true));
    window.addEventListener("hashchange", navegar);
  }

  /* ---------- avisos no app: "lançaram um tempo seu" ----------
     Só no app da loja e só para quem marcou "Sou eu": o aparelho passa a seguir aquele atleta
     (seguir_atleta no banco) e, quando um professor lança um tempo dele, a função
     supabase/functions/avisar-tempo manda a notificação. Tocar no aviso abre o progresso. */
  const CHAVE_AVISOS = "srg-avisos";
  const temAvisos = () => !!(CAP && PLUG.PushNotifications && !DEMO);
  function avisosSalvos() { try { return JSON.parse(localStorage.getItem(CHAVE_AVISOS)) || null; } catch (e) { return null; } }
  function guardarAvisos(v) { try { v ? localStorage.setItem(CHAVE_AVISOS, JSON.stringify(v)) : localStorage.removeItem(CHAVE_AVISOS); } catch (e) {} }
  function botaoAvisos(a) {
    const on = (avisosSalvos() || {}).atleta === a.id;
    return '<button type="button" class="btn btn--ghost btn--sm avisos-btn" data-avisos="' + a.id + '" aria-pressed="' + on + '">' +
      ic("bell") + (on ? "Avisos ligados" : "Avisar meus tempos novos") + "</button>";
  }
  // pede o código de notificação do aparelho (Apple/Google) e espera a resposta
  function tokenDoAparelho() {
    const PN = PLUG.PushNotifications;
    return new Promise((ok, falha) => {
      const ouvintes = [];
      let feito = false;
      const fim = (fn, v) => {
        if (feito) return;
        feito = true;
        ouvintes.forEach((h) => Promise.resolve(h).then((x) => x && x.remove()).catch(() => {}));
        fn(v);
      };
      ouvintes.push(PN.addListener("registration", (t) => fim(ok, t.value)));
      ouvintes.push(PN.addListener("registrationError", (e) => fim(falha, new Error((e && e.error) || "registro"))));
      Promise.resolve(PN.register()).catch((e) => fim(falha, e));
      setTimeout(() => fim(falha, new Error("tempo")), 15000);
    });
  }
  async function ligarAvisos(id) {
    const PN = PLUG.PushNotifications;
    let p = await PN.checkPermissions();
    if (p.receive !== "granted" && p.receive !== "denied") p = await PN.requestPermissions();
    if (p.receive !== "granted") throw new Error("permissao");
    const token = await tokenDoAparelho();
    await rpc("seguir_atleta", { p_aparelho: token, p_plataforma: CAP.getPlatform(), p_atleta: id });
    guardarAvisos({ atleta: id, token });
  }
  async function desligarAvisos() {
    const s = avisosSalvos();
    guardarAvisos(null);
    if (s && s.token) await rpc("parar_avisos", { p_aparelho: s.token }).catch(() => {});
  }
  async function trocarAvisos(btn) {
    const id = btn.dataset.avisos, on = (avisosSalvos() || {}).atleta === id;
    btn.disabled = true;
    try {
      if (on) { await desligarAvisos(); toast("<b>Avisos desligados.</b>", "info"); }
      else { await ligarAvisos(id); toast("<b>Pronto!</b> Quando o professor lançar um tempo seu, o celular avisa.", "info"); }
    } catch (e) {
      toast(e && e.message === "permissao"
        ? "<b>As notificações estão bloqueadas.</b> Libere em Ajustes → Remo Game → Notificações."
        : "<b>Não deu para ligar os avisos.</b> Confira a internet e tente de novo.", "info");
    }
    if (rotaAtual === "progresso") renderProgresso(pgAtleta);
  }
  function ligarAvisosNoApp() {
    if (!temAvisos()) return;
    const PN = PLUG.PushNotifications;
    PN.addListener("pushNotificationActionPerformed", (acao) => {
      const id = acao && acao.notification && acao.notification.data && acao.notification.data.atleta;
      if (id) location.hash = "#/progresso/" + id;
    });
    // a cada abertura: se tiraram a permissão nos Ajustes, para de seguir; se o código do aparelho mudou, atualiza
    const s = avisosSalvos();
    if (!s) return;
    PN.checkPermissions().then((p) => {
      if (p.receive !== "granted") return desligarAvisos();
      return tokenDoAparelho().then((token) =>
        rpc("seguir_atleta", { p_aparelho: token, p_plataforma: CAP.getPlatform(), p_atleta: s.atleta }).then(() => {
          guardarAvisos({ atleta: s.atleta, token });
          if (token !== s.token) return rpc("parar_avisos", { p_aparelho: s.token });
        }));
    }).catch(() => {});
  }

  /* ---------- app no celular ----------
     sw.js guarda o site para abrir rápido (e sem internet); no celular, um aviso convida a instalar.
     Android/Chrome: o botão abre a instalação do próprio navegador. iPhone: mostra o caminho
     (Compartilhar → Adicionar à Tela de Início). Quem fecha o aviso não vê de novo por 30 dias. */
  function ligarApp() {
    // app da loja: os arquivos já estão dentro do app (sem service worker) e não tem o que "instalar"
    if (CAP) { document.documentElement.classList.add("is-app"); ligarAvisosNoApp(); return; }
    if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
    const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if (instalado) { document.documentElement.classList.add("is-app"); return; }
    const CHAVE_APP = "srg-app-dispensado";
    try { if (Date.now() - (+localStorage.getItem(CHAVE_APP) || 0) < 30 * 864e5) return; } catch (e) {}
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    let pedido = null, mostrou = false;
    const av = document.createElement("div");
    av.className = "app-aviso"; av.setAttribute("role", "dialog"); av.setAttribute("aria-label", "Instalar o app");
    function mostrar() {
      if (mostrou || !CELULAR.matches || rotaAtual === "tv") return; // na Área do professor o CSS esconde (body.na-area-prof)
      mostrou = true;
      const como = ios ? "Toque em <b>Compartilhar</b> " + ic("share") + " e depois em <b>Adicionar à Tela de Início</b>."
        : "No menu do navegador " + ic("dots") + ", toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.";
      av.innerHTML = '<img src="assets/icones/icone-192.png" alt="" width="44" height="44">' +
        '<div class="app-aviso__txt"><b>Instale o Remo Game</b><span>Ícone na tela inicial, abre em tela cheia</span>' +
        '<p class="app-aviso__como" hidden>' + como + "</p></div>" +
        '<button type="button" class="app-aviso__ok">' + (pedido ? "Instalar" : "Como?") + "</button>" +
        '<button type="button" class="app-aviso__x" aria-label="Agora não">' + ic("x") + "</button>";
      document.body.appendChild(av);
      requestAnimationFrame(() => requestAnimationFrame(() => av.classList.add("is-in")));
    }
    function fechar(lembrar) {
      av.classList.remove("is-in");
      setTimeout(() => av.remove(), 400);
      if (lembrar) try { localStorage.setItem(CHAVE_APP, String(Date.now())); } catch (e) {}
    }
    av.addEventListener("click", (e) => {
      if (e.target.closest(".app-aviso__x")) return fechar(true);
      if (!e.target.closest(".app-aviso__ok")) return;
      if (pedido) { pedido.prompt(); pedido.userChoice.then((r) => { pedido = null; fechar(r.outcome !== "accepted"); }); }
      else { $(".app-aviso__como", av).hidden = false; e.target.closest(".app-aviso__ok").hidden = true; }
    });
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedido = e; const b = $(".app-aviso__ok", av); if (b) b.textContent = "Instalar"; });
    window.addEventListener("appinstalled", () => fechar(false));
    setTimeout(mostrar, 4000);
  }

  /* ---------- início ---------- */
  // assinatura Studio Remo pousada na moldura de cada página (o remador do topo + o nome)
  const assinatura = '<span class="assinatura" aria-hidden="true">' + $(".brand__mark").innerHTML + "<span>Studio Remo</span></span>";
  $$(".view").forEach((v) => v.insertAdjacentHTML("beforeend", assinatura));
  montarFiltros();
  montarFiltrosCelular();
  montarSeletorAtleta();
  ligarRanking();
  ligarProgresso();
  ligarProfessor();
  ligarTV();
  ligarGlobais();
  if (DEMO) navegar();
  else {
    // abre na hora com a última cópia (se houver) e confere o banco; depois, a cada 20 s
    // (o telão e o ranking atualizam sozinhos quando um professor lança em qualquer aparelho)
    const temCopia = dadosGuardados();
    if (temCopia) { preencherSeletorAtleta(); navegar(); }
    const redesenhar = () => {
      preencherSeletorAtleta();
      if (rotaAtual === "ranking") renderRanking();
      else if (rotaAtual === "tv") renderTV();
      else if (rotaAtual === "progresso") { const { param } = lerRota(); renderProgresso(param); }
      else if (rotaAtual === "professor" && sessao != null) { renderKpis(); renderFila(); }
      else if (rotaAtual === "professor") renderGate();
    };
    carregarDados().then((mudou) => { if (!temCopia) { preencherSeletorAtleta(); navegar(); } else if (mudou) redesenhar(); },
      () => { if (!temCopia) navegar(); toast("<b>Sem conexão com o banco.</b> Tentando de novo…", "info"); });
    const conferir = () => { if (!document.hidden) carregarDados().then((m) => m && redesenhar(), () => {}); };
    setInterval(conferir, 20000);
    document.addEventListener("visibilitychange", conferir);
  }
  ligarApp();

  // gancho dos testes automáticos (pasta tests/): só existe quando o próprio teste pede, antes de abrir a página
  if (window.__SRG_TESTE__) window.__SRG_TESTE__.fn = { esc, slug, fmt, split, watts, distLbl, normal, iniciais, primeiro, parseTempo, faixaDe, rotuloCategoria, idadeDe, curto, FAIXAS, DEMO };
})();
