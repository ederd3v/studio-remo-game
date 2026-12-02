# 🧪 Relatório de testes automáticos — Studio Remo Game

- **Gerado em:** 02/12/2026, 09:38:51 (horário de Brasília)
- **Ferramenta:** Playwright (Google Chrome de verdade) + PGlite (Postgres de teste com o mesmo `supabase/schema.sql` do site)
- **Resultado:** **122 de 122 testes passaram** · 0 falharam · 8 arquivos
- **Onde roda:** site **oficial** (não a demonstração), em celular 375×812, computador 1280×800 e TV 1920×1080
- **Segurança dos dados:** nenhum teste encosta no banco do cliente — as chamadas ao Supabase são desviadas para o banco de teste
- **Como gerar de novo:** `npm install` (uma vez) e `npm run test:relatorio`

## Resumo por área

| Arquivo de teste | O que cobre | Testes | Resultado |
|---|---|---|---|
| `tests/banco.spec.js` | Banco de dados: PIN, bloqueio, sessão, cadastro, tempos, remoção e proteção das tabelas | 29 | ✅ 29/29 |
| `tests/unidade.spec.js` | Funções de cálculo: tempo m:ss.d, split, watts, faixas de idade, textos e segurança (XSS) | 12 | ✅ 12/12 |
| `tests/uso-navegacao.spec.js` | Navegação: páginas, menu, tema, sem internet, acessibilidade e toque | 25 | ✅ 25/25 |
| `tests/uso-ranking.spec.js` | Ranking: ordem, pódio, busca, filtros, categorias, recordes e card | 20 | ✅ 20/20 |
| `tests/uso-progresso.spec.js` | Meu progresso: perfil, gráfico, 'Sou eu' e card Você | 6 | ✅ 6/6 |
| `tests/uso-professor.spec.js` | Área do professor: PIN, cadastro de atleta, lançar e tirar tempo, sessão | 20 | ✅ 20/20 |
| `tests/uso-tv.spec.js` | Telão: top 5, troca automática, atualização sozinha, cabe na TV | 7 | ✅ 7/7 |
| `tests/uso-demo.spec.js` | Demonstração (?demo) continua funcionando separada do oficial | 3 | ✅ 3/3 |

## Por tamanho de tela

| Onde | Testes | Resultado |
|---|---|---|
| Node/Chrome | 41 | ✅ 41/41 |
| 📱 Celular 375×812 | 53 | ✅ 53/53 |
| 💻 Computador 1280×800 | 21 | ✅ 21/21 |
| 📺 TV 1920×1080 | 7 | ✅ 7/7 |

## Todos os testes

### `tests/banco.spec.js` — Banco de dados: PIN, bloqueio, sessão, cadastro, tempos, remoção e proteção das tabelas

| Teste | Node/Chrome |
|---|---|
| Leitura pública (ranking, perfil e telão) › lista só os professores ativos, na ordem das unidades, sem PIN | ✅ |
| Leitura pública (ranking, perfil e telão) › o público vê só o primeiro nome e a inicial do sobrenome (LGPD) | ✅ |
| Leitura pública (ranking, perfil e telão) › o site não consegue ler nem gravar as tabelas direto (só pelas funções) | ✅ |
| Entrar com PIN › PIN certo abre a sessão e devolve nome e unidade | ✅ |
| Entrar com PIN › PIN errado conta as tentativas e bloqueia na 5ª por 15 minutos | ✅ |
| Entrar com PIN › passado o bloqueio, o PIN certo entra e zera as tentativas | ✅ |
| Entrar com PIN › acertar o PIN zera os erros anteriores | ✅ |
| Entrar com PIN › professor desativado ou inexistente não entra | ✅ |
| Entrar com PIN › PIN vazio conta como errado | ✅ |
| Sessão do professor › sem sessão válida, nada é gravado nem lido | ✅ |
| Sessão do professor › sessão vencida (mais de 14 h) não vale | ✅ |
| Sessão do professor › a sessão dura 14 horas | ✅ |
| Sessão do professor › Sair encerra a sessão | ✅ |
| Sessão do professor › professor desativado perde a sessão aberta na hora | ✅ |
| Cadastrar atleta › cadastra e já devolve nome curto e idade | ✅ |
| Cadastrar atleta › recusa nome sem sobrenome ou curto demais | ✅ |
| Cadastrar atleta › recusa nascimento inválido (futuro, menos de 8 anos, antes de 1920 ou vazio) | ✅ |
| Cadastrar atleta › a mesma pessoa (nome + nascimento) não vira dois cadastros, nem com maiúsculas ou espaços diferentes | ✅ |
| Cadastrar atleta › sexo e unidade só aceitam os valores do site | ✅ |
| Lançar tempo › o tempo entra validado, arredondado e assinado pelo professor | ✅ |
| Lançar tempo › limites do 500m: aceita 60s a 300s | ✅ |
| Lançar tempo › limites do 1000m: aceita 130s a 600s | ✅ |
| Lançar tempo › limites do best time: aceita 30s a 900s | ✅ |
| Lançar tempo › recusa distância que não existe (ex.: 2.000m), tempo vazio e atleta inexistente | ✅ |
| Lançar tempo › atleta desativado não recebe tempo e some do ranking com os tempos dele | ✅ |
| Tirar tempo lançado errado e registro › o tempo sai do ranking, mas fica no registro com quem tirou | ✅ |
| Tirar tempo lançado errado e registro › não dá para tirar o mesmo tempo duas vezes nem um tempo que não existe | ✅ |
| Tirar tempo lançado errado e registro › o registro mostra os 40 mais recentes, do mais novo para o mais velho | ✅ |
| Unidades › só Itajaí, Navegantes e Balneário Camboriú; Joinville e Florianópolis são recusadas | ✅ |

### `tests/unidade.spec.js` — Funções de cálculo: tempo m:ss.d, split, watts, faixas de idade, textos e segurança (XSS)

| Teste | Node/Chrome |
|---|---|
| Tempo do ergômetro › formata segundos como m:ss.d | ✅ |
| Tempo do ergômetro › lê o tempo do jeito que o professor digita | ✅ |
| Tempo do ergômetro › recusa o que não é tempo | ✅ |
| Tempo do ergômetro › split /500m e watts (fórmula da Concept2) | ✅ |
| Tempo do ergômetro › nome das categorias | ✅ |
| Faixas de idade (A a L) › 12 faixas de 5 em 5 anos, a última 70+ | ✅ |
| Faixas de idade (A a L) › cada idade cai na faixa certa, inclusive nas viradas | ✅ |
| Faixas de idade (A a L) › idade pela data de nascimento, contando o aniversário | ✅ |
| Faixas de idade (A a L) › título da categoria no ranking e no telão | ✅ |
| Textos e segurança › escapa HTML (um nome não consegue injetar código na página) | ✅ |
| Textos e segurança › busca ignora acento e maiúscula | ✅ |
| Textos e segurança › iniciais do avatar e nome curto | ✅ |

### `tests/uso-navegacao.spec.js` — Navegação: páginas, menu, tema, sem internet, acessibilidade e toque

| Teste | 📱 Celular 375×812 | 💻 Computador 1280×800 |
|---|---|---|
| Páginas e menu › Ranking: abre sem erro, sem rolar para o lado e com o menu marcado | ✅ | ✅ |
| Páginas e menu › Meu progresso: abre sem erro, sem rolar para o lado e com o menu marcado | ✅ | ✅ |
| Páginas e menu › Área do professor: abre sem erro, sem rolar para o lado e com o menu marcado | ✅ | ✅ |
| Páginas e menu › o menu leva a cada página | ✅ | ✅ |
| Páginas e menu › endereço desconhecido cai no ranking | ✅ | ✅ |
| Páginas e menu › a página Escopo (interna, de venda) não abre no site oficial | ✅ | ✅ |
| Páginas e menu › o logo leva de volta ao ranking | ✅ | ✅ |
| Páginas e menu › botão de tema alterna claro/escuro e lembra ao voltar | ✅ | ✅ |
| Sem internet ou banco fora do ar › avisa e não quebra a página | ✅ | ✅ |
| Sem internet ou banco fora do ar › mostra a última cópia que o aparelho viu | ✅ | ✅ |
| Sem internet ou banco fora do ar › volta a funcionar sozinho quando o banco volta | ✅ | ✅ |
| Acessibilidade e toque › todo botão e link tem nome (leitor de tela) e todo campo tem rótulo | ✅ | ✅ |
| Acessibilidade e toque › no celular, os botões principais têm pelo menos 44 px (bom para o dedo) | ✅ | — |

### `tests/uso-ranking.spec.js` — Ranking: ordem, pódio, busca, filtros, categorias, recordes e card

| Teste | 📱 Celular 375×812 | 💻 Computador 1280×800 |
|---|---|---|
| sem nenhum tempo: mensagem clara, sem quebrar | ✅ | ✅ |
| abre no Geral, do mais rápido para o mais lento, só com nome curto | ✅ | ✅ |
| no celular aparece o pódio dos 3 primeiros | ✅ | — |
| busca pelo nome, sem precisar de acento | ✅ | ✅ |
| filtro por sexo, faixa de idade e unidade | ✅ | ✅ |
| categorias 1.000m e Best time mostram só quem tem tempo nelas | ✅ | ✅ |
| a gaveta de filtros do celular abre e fecha pelo X e pelo fundo | ✅ | — |
| recordes da casa mostram o melhor tempo de cada categoria | ✅ | ✅ |
| botão Card monta a imagem do recorde e fecha | ✅ | ✅ |
| tocar no atleta abre o perfil dele | ✅ | ✅ |
| filtro de unidade mostra só Itajaí, Navegantes e Balneário Camboriú | ✅ | ✅ |

### `tests/uso-progresso.spec.js` — Meu progresso: perfil, gráfico, 'Sou eu' e card Você

| Teste | 📱 Celular 375×812 |
|---|---|
| sem atletas: explica que o professor precisa cadastrar | ✅ |
| escolher o atleta mostra o perfil, a evolução e o histórico | ✅ |
| trocar a categoria do gráfico; categoria sem tempo fica desligada | ✅ |
| 'Sou eu' liga o card Você no ranking e lembra depois | ✅ |
| perfil de atleta que não existe não quebra a página | ✅ |
| dois atletas com o mesmo nome curto: a idade diferencia na lista | ✅ |

### `tests/uso-professor.spec.js` — Área do professor: PIN, cadastro de atleta, lançar e tirar tempo, sessão

| Teste | 📱 Celular 375×812 |
|---|---|
| Entrar com PIN › mostra os professores do banco, um por linha no celular | ✅ |
| Entrar com PIN › PIN errado avisa quantas tentativas restam e limpa as bolinhas | ✅ |
| Entrar com PIN › na 5ª tentativa errada bloqueia; o PIN certo só volta a valer depois | ✅ |
| Entrar com PIN › Limpar apaga os dígitos; ENTRAR com menos de 4 avisa | ✅ |
| Entrar com PIN › PIN certo abre o painel com o nome do professor | ✅ |
| Entrar com PIN › o PIN é do professor escolhido (PIN de outro não entra) | ✅ |
| Entrar com PIN › teclado físico também digita o PIN | ✅ |
| Sessão › recarregar a página mantém a sessão; Sair encerra no banco | ✅ |
| Sessão › sessão que venceu: avisa e pede o PIN de novo, sem perder a página | ✅ |
| Cadastrar atleta › confere nome, sexo e nascimento antes de cadastrar | ✅ |
| Cadastrar atleta › cadastra, já deixa selecionado e aparece no ranking depois do 1º tempo | ✅ |
| Cadastrar atleta › mesma pessoa duas vezes: pergunta antes e o banco recusa | ✅ |
| Cadastrar atleta › Cancelar fecha o cadastro sem criar nada | ✅ |
| Cadastrar atleta › nome com código HTML aparece como texto (não executa nada) | ✅ |
| Lançar tempo › botão só liga com atleta e tempo válido; mostra split, watts e posição | ✅ |
| Lançar tempo › categoria troca o exemplo do campo de tempo | ✅ |
| Lançar tempo › tempo normal, recorde pessoal e recorde da casa comemoram diferente | ✅ |
| Lançar tempo › o link 'Ver no ranking' do aviso leva à categoria do atleta | ✅ |
| Lançar tempo › tirar tempo lançado errado: pergunta, some do ranking e fica no registro | ✅ |
| Lançar tempo › no celular o painel inteiro cabe na tela, sem rolar para o lado | ✅ |

### `tests/uso-tv.spec.js` — Telão: top 5, troca automática, atualização sozinha, cabe na TV

| Teste | 📺 TV 1920×1080 |
|---|---|
| abre pelo botão TV, grande, sem menu nem rodapé, com os 5 primeiros | ✅ |
| troca de categoria sozinha a cada 12 s e o botão liga/desliga | ✅ |
| tempo lançado em outro aparelho aparece sozinho no telão (até 20 s) | ✅ |
| Sair da TV e a tecla Esc voltam ao ranking | ✅ |
| telão vazio mostra aviso, sem quebrar | ✅ |
| também cabe numa TV HD (1280×720) | ✅ |
| os botões do telão somem parados e voltam com mouse ou toque | ✅ |

### `tests/uso-demo.spec.js` — Demonstração (?demo) continua funcionando separada do oficial

| Teste | 📱 Celular 375×812 |
|---|---|
| ?demo mostra dados fictícios, avisa no rodapé e não chama o banco | ✅ |
| ?demo: qualquer PIN entra e Restaurar demo funciona | ✅ |
| ?demo: a página Escopo abre | ✅ |

## Problemas encontrados e corrigidos (28/11/2026)

Achados na revisão do site oficial no celular e pela bateria de testes. Todos corrigidos e cobertos por teste.

| # | Onde | O que acontecia | Correção | Teste que cobre |
|---|---|---|---|---|
| 1 | Rodapé (todas as páginas) | O site oficial dizia "Mockup de interface · dados fictícios para validação visual" | Aviso só aparece no `?demo` | `uso-navegacao` › páginas sem "mockup" |
| 2 | Área do professor, celular | Nomes longos ("Professor Navegantes") estouravam a moldura: a página rolava para o lado (394 px numa tela de 375) | Um professor por linha no celular, letra maior | `uso-professor` › um por linha; `uso-navegacao` › sem rolar |
| 3 | Ranking | Abria em "Masculino · 20–24 anos": com o banco começando, quase sempre vazio | Oficial abre no **Geral**; mensagem própria quando ainda não há tempo | `uso-ranking` › abre no Geral |
| 4 | Página Escopo | O texto interno de venda abria no site oficial digitando `#/escopo` | Escopo só existe na demonstração | `uso-navegacao` › Escopo não abre |
| 5 | Botão de tema, celular | 34 px: pequeno para o dedo (mínimo recomendado 44 px) | 44 px no celular | `uso-navegacao` › botões ≥ 44 px |
| 6 | Telão 1920×1080 | A margem de cima "vazava" e empurrava tudo 18 px: cortava a assinatura Studio Remo embaixo | `display: flow-root` no modo TV | `uso-tv` › não rola, cabe em Full HD e HD |

## Comportamentos conferidos (decisões, não erros)

- **Qualquer professor pode tirar um tempo lançado por outro** — o registro guarda quem lançou e quem tirou. Útil quando um erra e o colega corrige.
- **"Lançados hoje" mostra os tempos do dia de todos os professores**, não só os seus.
- **Limites de tempo**: o site recusa antes do banco (500m 1:10–4:00, 1.000m 2:30–8:00, best time 0:40–10:00); o banco tem uma margem maior por segurança.
- **Telão só para TV** (decisão de 07/10): não é testado no celular.
- **O que os testes não cobrem**: o celular físico (só a simulação de tela), instalar como app (PWA) e o banco Supabase real — esses ficam para o teste manual.
