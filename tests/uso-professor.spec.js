// Área do professor (site oficial): PIN, bloqueio, cadastro de atleta, lançar e tirar tempo, sessão.
import { test, expect, abrir, digitarPin, entrarComoProfessor, semRolagemLateral, PIN_TESTE } from "./site.js";

const toast = (page) => page.locator("#toasts");
const msgPin = (page) => page.locator("#pinmsg");

test.describe("Entrar com PIN", () => {
  test("mostra os professores do banco, um por linha no celular", async ({ page }, info) => {
    await abrir(page, "professor");
    await expect(page.locator(".profopt")).toHaveCount(2);
    await expect(page.locator(".profopt").first()).toContainText("Prof. Teste");
    await expect(page.locator(".profopt").first()).toContainText("Itajaí");
    if (info.project.name === "celular") {
      const [a, b] = await page.locator(".profopt").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
      expect(b).toBeGreaterThan(a); // um embaixo do outro
    }
    await semRolagemLateral(page);
  });

  test("PIN errado avisa quantas tentativas restam e limpa as bolinhas", async ({ page }) => {
    await abrir(page, "professor");
    await digitarPin(page, "9999");
    await expect(msgPin(page)).toHaveText("PIN errado. Mais 4 tentativas antes de bloquear por 15 min.");
    await expect(page.locator("#dots i.on")).toHaveCount(0);
    await digitarPin(page, "8888");
    await expect(msgPin(page)).toContainText("Mais 3 tentativas");
  });

  test("na 5ª tentativa errada bloqueia; o PIN certo só volta a valer depois", async ({ page }) => {
    await abrir(page, "professor");
    const avisos = [];
    for (let i = 0; i < 5; i++) { await digitarPin(page, "9999"); await expect(msgPin(page)).toContainText("PIN errado"); avisos.push(await msgPin(page).textContent()); }
    expect(avisos[3]).toContain("Mais 1 tentativa antes");
    expect(avisos[4]).toBe("PIN errado. Bloqueado por 15 minutos.");
    await digitarPin(page, PIN_TESTE);
    await expect(msgPin(page)).toContainText(/Muitas tentativas erradas\. Tente de novo em 1[45] min\./);
    await expect(page.locator("#pf-sair")).toHaveCount(0);
  });

  test("Limpar apaga os dígitos; ENTRAR com menos de 4 avisa", async ({ page }) => {
    await abrir(page, "professor");
    await digitarPin(page, "24");
    await expect(page.locator("#dots i.on")).toHaveCount(2);
    await page.locator('.key[data-k="c"]').click();
    await expect(page.locator("#dots i.on")).toHaveCount(0);
    await digitarPin(page, "1");
    await page.locator('.key[data-k="ok"]').click();
    await expect(msgPin(page)).toHaveText("Digite os 4 dígitos do seu PIN.");
  });

  test("PIN certo abre o painel com o nome do professor", async ({ page }) => {
    await entrarComoProfessor(page);
    await expect(page.locator(".dash__who")).toContainText("Prof. Teste Itajaí");
    await expect(page.locator(".dash__who")).toContainText("Sessão aberta");
    await semRolagemLateral(page);
  });

  test("o PIN é do professor escolhido (PIN de outro não entra)", async ({ page }) => {
    await abrir(page, "professor");
    await page.locator(".profopt", { hasText: "Itajaí 2" }).click();
    await digitarPin(page, PIN_TESTE); // é o PIN do de Itajaí
    await expect(msgPin(page)).toContainText("PIN errado");
    await digitarPin(page, "1357");
    await expect(page.locator(".dash__who")).toContainText("Prof. Teste Itajaí 2");
  });

  test("teclado físico também digita o PIN", async ({ page }) => {
    await abrir(page, "professor");
    await page.keyboard.type(PIN_TESTE);
    await expect(page.locator("#pf-sair")).toBeVisible();
  });
});

test.describe("Sessão", () => {
  test("recarregar a página mantém a sessão; Sair encerra no banco", async ({ page, banco }) => {
    await entrarComoProfessor(page);
    await page.reload();
    await expect(page.locator("#pf-sair")).toBeVisible();
    await page.locator("#pf-sair").click();
    await expect(page.locator("#gate")).toBeVisible();
    await expect.poll(async () => (await banco.query("select count(*)::int as n from public.sessoes")).rows[0].n).toBe(0);
  });

  test("sessão que venceu: avisa e pede o PIN de novo, sem perder a página", async ({ page, banco, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    await banco.exec("delete from public.sessoes");
    await page.locator("#l-atleta").selectOption({ index: 2 });
    await page.locator("#l-tempo").fill("1:45.0");
    await page.locator("#l-go").click();
    await expect(toast(page)).toContainText("A sessão terminou");
    await expect(page.locator("#gate")).toBeVisible();
  });
});

test.describe("Cadastrar atleta", () => {
  async function abrirCadastro(page) {
    await page.locator("#l-atleta").selectOption("__novo");
    await expect(page.locator("#novo")).toBeVisible();
  }

  test("confere nome, sexo e nascimento antes de cadastrar", async ({ page }) => {
    await entrarComoProfessor(page);
    await abrirCadastro(page);
    await page.locator("#n-nome").fill("Fernanda");
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("Escreva nome e sobrenome");
    await page.locator("#n-nome").fill("Fernanda Kuhn");
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("Escolha o sexo");
    await page.locator('#n-sexo [data-s="F"]').click();
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("Falta a data de nascimento");
  });

  test("cadastra, já deixa selecionado e aparece no ranking depois do 1º tempo", async ({ page }) => {
    await entrarComoProfessor(page);
    await abrirCadastro(page);
    await page.locator("#n-nome").fill("  Fernanda   Kuhn ");
    await page.locator('#n-sexo [data-s="F"]').click();
    await page.locator("#n-nasc").fill("1998-04-12");
    // uma unidade só: o campo Unidade fica escondido e já vem com Itajaí
    await expect(page.locator("#n-uni")).toBeHidden();
    await expect(page.locator("#n-uni")).toHaveValue("ITJ");
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("Fernanda Kuhn cadastrado");
    await expect(page.locator("#novo")).toBeHidden();
    await expect(page.locator("#l-atleta option:checked")).toContainText("Fernanda Kuhn");
    await page.locator("#l-tempo").fill("1:55.0");
    await page.locator("#l-go").click();
    await expect(toast(page)).toContainText("Recorde da casa caiu");
    await abrir(page, "ranking");
    await expect(page.locator('.view[data-view="ranking"]')).toContainText("Fernanda K.");
  });

  test("mesma pessoa duas vezes: pergunta antes e o banco recusa", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    await abrirCadastro(page);
    await page.locator("#n-nome").fill("Pedro Hoffmann");
    await page.locator('#n-sexo [data-s="M"]').click();
    await page.locator("#n-nasc").fill("2004-06-01");
    let perguntou = "";
    page.once("dialog", (d) => { perguntou = d.message(); });
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("Esse atleta já está cadastrado");
    expect(perguntou).toContain("Já existe Pedro Hoffmann");
  });

  test("Cancelar fecha o cadastro sem criar nada", async ({ page, banco }) => {
    await entrarComoProfessor(page);
    await abrirCadastro(page);
    await page.locator("#n-nome").fill("Alguém Teste");
    await page.locator("#n-cancelar").click();
    await expect(page.locator("#novo")).toBeHidden();
    expect((await banco.query("select count(*)::int as n from public.atletas")).rows[0].n).toBe(0);
  });

  test("nome com código HTML aparece como texto (não executa nada)", async ({ page }) => {
    await entrarComoProfessor(page);
    await abrirCadastro(page);
    await page.locator("#n-nome").fill('Teste <img src=x onerror="window.__xss=1">');
    await page.locator('#n-sexo [data-s="M"]').click();
    await page.locator("#n-nasc").fill("1990-01-01");
    await page.locator("#n-salvar").click();
    await expect(toast(page)).toContainText("cadastrado");
    await page.locator("#l-tempo").fill("1:50.0");
    await page.locator("#l-go").click();
    await abrir(page, "ranking");
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });
});

test.describe("Lançar tempo", () => {
  test("botão só liga com atleta e tempo válido; mostra split, watts e posição", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    await expect(page.locator("#l-go")).toBeDisabled();
    const valor = await page.locator("#l-atleta option", { hasText: "Carlos Mendes" }).getAttribute("value");
    await page.locator("#l-atleta").selectOption(valor);
    await page.locator("#l-tempo").fill("abc");
    await expect(page.locator("#l-prev")).toContainText("Tempo fora do padrão para 500m");
    await expect(page.locator("#l-go")).toBeDisabled();
    await page.locator("#l-tempo").fill("0:50.0");
    await expect(page.locator("#l-go")).toBeDisabled();
    await page.locator("#l-tempo").fill("1:40,0");
    await expect(page.locator("#l-split")).toHaveText("1:40.0");
    await expect(page.locator("#l-watts")).toHaveText("350 W");
    await expect(page.locator("#l-prev")).toContainText("Recorde pessoal −5.0s");
    await expect(page.locator("#l-go")).toBeEnabled();
  });

  test("categoria troca o exemplo do campo de tempo", async ({ page }) => {
    await entrarComoProfessor(page);
    const ex = { 500: "1:42.5", 1000: "3:35.0", 1: "1:35.0" };
    for (const [d, placeholder] of Object.entries(ex)) {
      await page.locator(`#l-dist button[data-d="${d}"]`).click();
      await expect(page.locator(`#l-dist button[data-d="${d}"]`)).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#l-tempo")).toHaveAttribute("placeholder", placeholder);
    }
  });

  test("tempo normal, recorde pessoal e recorde da casa comemoram diferente", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    // Pedro (1:39.4) divide a faixa B masculina com o Lucas, dono do recorde (1:38.0)
    const valor = await page.locator("#l-atleta option", { hasText: "Pedro Hoffmann" }).getAttribute("value");
    await page.locator("#l-atleta").selectOption(valor);
    const hoje = await page.locator("#pf-queue .qitem").count();
    const lancar = async (t) => { await page.locator("#l-tempo").fill(t); await page.locator("#l-go").click(); };
    await lancar("1:50.0");
    await expect(toast(page)).toContainText("Tempo validado");
    await lancar("1:39.0");
    await expect(toast(page)).toContainText("Recorde pessoal");
    await lancar("1:37.0");
    await expect(toast(page)).toContainText("Recorde da casa caiu");
    await expect(toast(page)).toContainText("Destronou Lucas B.");
    await expect(page.locator("#l-tempo")).toHaveValue(""); // campo limpo para o próximo
    await expect(page.locator("#pf-queue .qitem")).toHaveCount(hoje + 3); // entram em Lançados hoje
    await abrir(page, "ranking");
    await expect(page.locator('.view[data-view="ranking"]')).toContainText("1:37.0");
  });

  test("o link 'Ver no ranking' do aviso leva à categoria do atleta", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    const valor = await page.locator("#l-atleta option", { hasText: "Ana Paula Souza" }).getAttribute("value");
    await page.locator("#l-atleta").selectOption(valor);
    await page.locator("#l-tempo").fill("1:49.0");
    await page.locator("#l-go").click();
    await toast(page).getByText("Ver no ranking").first().click();
    await expect(page.locator('.view.is-active[data-view="ranking"]')).toBeVisible();
    await expect(page.locator("#rk-info")).toContainText("Feminino · Cat. B");
  });

  test("tirar tempo lançado errado: pergunta, some do ranking e fica no registro", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    const valor = await page.locator("#l-atleta option", { hasText: "Carlos Mendes" }).getAttribute("value");
    await page.locator("#l-atleta").selectOption(valor);
    await page.locator("#l-tempo").fill("1:36.0");
    await page.locator("#l-go").click();
    await expect(toast(page)).toContainText("Recorde da casa caiu");
    const itens = page.locator("#pf-queue .qitem");
    await expect(itens.first()).toContainText("1:36.0"); // o mais novo fica em cima
    await expect(itens.first()).toContainText("Carlos Mendes"); // dentro da Área do professor, nome completo
    const antes = await itens.count();
    // primeiro desiste
    page.respostaDialogo = false;
    await page.locator("#pf-queue [data-tirar]").first().click();
    await expect(itens).toHaveCount(antes);
    // agora confirma
    page.respostaDialogo = true;
    await page.locator("#pf-queue [data-tirar]").first().click();
    await expect(toast(page)).toContainText("Tempo tirado do ranking");
    expect(page.ultimoDialogo || "").toContain("Carlos Mendes");
    await expect(itens).toHaveCount(antes - 1);
    await expect(page.locator("#pf-queue")).not.toContainText("1:36.0");
    await expect(page.locator("#pf-log")).toContainText(/removeu|tirou/);
    await abrir(page, "ranking");
    await expect(page.locator('.view[data-view="ranking"]')).not.toContainText("1:36.0");
  });

  test("no celular o painel inteiro cabe na tela, sem rolar para o lado", async ({ page, semear }) => {
    await semear();
    await entrarComoProfessor(page);
    await page.locator("#l-atleta").selectOption("__novo");
    await semRolagemLateral(page);
  });
});
