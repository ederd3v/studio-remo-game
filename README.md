# Studio Remo Game

Ranking de remo indoor do Studio Remo, em Itajaí/SC (desde 03/12/2026 a única sede oficial). Os professores lançam os tempos do ergômetro (500m, 1.000m e Best time),
e o ranking, o progresso de cada atleta e o telão da academia se atualizam sozinhos.

- No ar: https://ederd3v.github.io/studio-remo-game/ (GitHub Pages, publica a branch `main`)
- Telão: https://ederd3v.github.io/studio-remo-game/#/tv
- Demonstração com dados fictícios: https://ederd3v.github.io/studio-remo-game/?demo

## Como está montado

Não tem build nem framework: é HTML, CSS e JavaScript puro, e o banco é o Supabase (Postgres).

| Arquivo | O que é |
|---|---|
| `index.html` | A página única, com as telas (ranking, progresso, professor, telão) |
| `assets/app.js` | Toda a lógica: rotas por `#/`, filtros, pódio, gráfico, Área do professor, telão, card de compartilhar |
| `assets/styles.css` | Visual (padrão abaixo), celular primeiro |
| `assets/config.js` | Endereço do Supabase e a chave **pública** (pode ficar no site) |
| `assets/logo.js` | Desenha o logo "GAME" nas placas verdes |
| `manifest.webmanifest`, `sw.js` | Faz o site instalar como app no celular (PWA) e abrir sem internet |
| `privacidade.html` | Política de privacidade (LGPD), exigida pelas lojas de app |
| `supabase/schema.sql` | O banco inteiro: tabelas, funções da API e permissões |
| `supabase/migracoes/` | Mudanças no banco para rodar no SQL Editor (o `schema.sql` já tem tudo) |
| `supabase/functions/avisar-tempo` | Manda a notificação "lançaram um tempo seu" para o app do iPhone |
| `app/` | App da App Store (Capacitor): o mesmo site dentro do app. Passo a passo em [`app/LEIA-ME.md`](app/LEIA-ME.md) |
| `tests/` | Testes automáticos (Playwright + Postgres de teste) |
| `dev/` | Ferramentas locais: servidor, visão de celular, página do logo |

### Banco e segurança

O site **não lê as tabelas direto**: o RLS está ligado e sem nenhuma policy, então a chave pública só consegue
chamar as funções abaixo (todas `security definer`, em `supabase/schema.sql`). Chamada: `POST {url}/rest/v1/rpc/{função}`
com os cabeçalhos `apikey: {chave}` e `Content-Type: application/json`.

| Função | Para quê |
|---|---|
| `dados_publicos()` | Atletas (só nome curto, ex.: "Lucas B.", por causa da LGPD), tempos validados e professores ativos |
| `entrar(p_professor, p_pin)` | Login do professor com PIN de 4 números. Devolve um `token` (sessão de 14 h). 5 erros bloqueiam por 15 min |
| `sair(p_token)` | Encerra a sessão |
| `atletas_da_sessao(p_token)` | Lista completa de atletas (nome inteiro e nascimento), só para professor logado |
| `cadastrar_atleta(p_token, p_nome, p_sexo, p_nasc, p_unidade)` | Cadastra atleta (`sexo` M/F, `unidade` pela sigla) |
| `lancar_tempo(p_token, p_atleta, p_dist, p_t)` | Lança um tempo. `p_dist` 500, 1000 ou 1 (Best time); `p_t` em segundos |
| `remover_tempo(p_token, p_id)` | Tira um tempo do ranking |
| `registro(p_token)` | Histórico do que cada professor lançou e removeu |
| `seguir_atleta(p_aparelho, p_plataforma, p_atleta)` | O app do celular passa a receber aviso de tempo novo daquele atleta (máx. 10 aparelhos por atleta) |
| `parar_avisos(p_aparelho)` | Desliga os avisos do aparelho |

Os PINs ficam no banco só como hash bcrypt. Senhas do banco, chave secreta e PINs **nunca** entram neste
repositório (ele é público). Quem precisar deles pede ao Eder.

`aviso_do_tempo` e `esquecer_aparelho` não ficam abertas para o site: só a função `avisar-tempo` chama, com a chave secreta.

### Lojas de app

- **App Store (iPhone)**: pasta `app/` (Capacitor). O `app.js` percebe que está no app (`window.Capacitor`, classe `html.nativo`)
  e troca o compartilhar/vibrar pelos do celular, liga os avisos e esconde o aviso de instalar e o telão. Ver [`app/LEIA-ME.md`](app/LEIA-ME.md).
- **Play Store (Android)**: TWA gerado no pwabuilder.com a partir do site publicado. Precisa de domínio próprio
  (o `/.well-known/assetlinks.json` tem que ficar na raiz do domínio).
- O login de demonstração para os revisores das lojas fica fora do Git (pasta `privado/`, no `.gitignore`).

### Unidades

Siglas e cores ficam em `UNIDADES` (`assets/app.js`), nas variáveis `--u-*` (`assets/styles.css`) e na tabela
`unidades` do banco. Para criar uma unidade nova é preciso mexer nos três lugares.
Hoje só existe Itajaí (ITJ); com uma unidade só, o site esconde o filtro de unidade e a escolha de unidade no
cadastro do atleta. Ao acrescentar a segunda, os dois voltam a aparecer sozinhos.

## Rodar no computador

Precisa só do Python 3.

```bash
python3 dev/devserver.py
```

- Site: http://localhost:5173 (já usa o banco real; com `?demo` usa dados fictícios)
- Visão de celular: http://localhost:5173/dev/mobile.html
- Telão: http://localhost:5173/#/tv

Mais detalhes em [`dev/LEIA-ME.md`](dev/LEIA-ME.md).

## Testes

Precisa do Node 20+ e do Google Chrome instalado (os testes usam o Chrome da máquina e não baixam navegador).

```bash
npm install
npm test
```

São mais de 120 testes: banco (as funções do `schema.sql` rodando num Postgres de teste, o PGlite), funções do site
e uso de verdade no celular (375×812), no computador e no telão (1920×1080). Os testes **não encostam no banco
real**: as chamadas ao Supabase são desviadas para o banco de teste. Último relatório: [`RELATORIO-DE-TESTES.md`](RELATORIO-DE-TESTES.md).

## Padrão visual (obrigatório)

Fundo preto, verdes `#00FC27` e `#32D94B`, moldura em todas as páginas, títulos em Bebas Neue, o "GAME" em
placas verdes rachadas, recorde em branco e a sigla da unidade (ITJ) sempre junto da cor.
O público principal usa celular e nem sempre tem intimidade com tecnologia: botões grandes, poucos passos,
nada de rolagem para o lado.

## Publicar

A branch de trabalho é a `modo-tv`. Publicar é juntar na `main` (o GitHub Pages publica sozinho) e subir o
número `?v=` do `styles.css` e do `app.js` no `index.html`, para o celular não ficar com a versão velha.
Nada vai para a `main` sem o Eder autorizar.
