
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
