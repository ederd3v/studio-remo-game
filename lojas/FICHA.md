# Ficha das lojas — Studio Remo Game

Tudo o que a App Store Connect e o Play Console pedem, pronto para copiar e colar.
Os prints estão em `lojas/prints/` (refazer com `node lojas/gerar-prints.mjs`, usa atletas fictícios).
Dados da empresa conferidos na Receita em 09/12/2026.

## Dados gerais (as duas lojas)

| Campo | Valor |
|---|---|
| Nome do app | Studio Remo Game |
| Pacote / Bundle ID | `br.com.studioremo.game` |
| Categoria | Esportes (App Store: Esportes · Play: Esportes) |
| Site | `https://studioremo.com.br` |
| Política de privacidade | `https://studioremo.com.br/privacidade.html` |
| E-mail de contato | contato@studioremo.com.br (redireciona pra Stéfani e pro Éder, pelo ImprovMX) |
| Empresa (vendedor) | Studio Remo Game Promotora de Eventos Esportivos Ltda. · CNPJ 95.801.247/0001-13 |
| Endereço | Rua Jorge Tzachel, 200, Fazenda, Itajaí/SC, CEP 88301-600 |
| Preço | Grátis, sem compras no app, sem anúncios |
| Idioma principal | Português (Brasil) |

## Textos

**Subtítulo** (App Store, até 30): `Ranking de remo indoor`

**Descrição curta** (Play, até 80):
`Ranking de remo indoor do Studio Remo: seus tempos, recordes e sua evolução.`

**Texto promocional** (App Store, até 170, dá para trocar sem nova versão):
`Bateu recorde no remo? O professor lança o tempo e você recebe o aviso na hora. Veja sua posição no ranking e compartilhe o card do recorde.`

**Palavras-chave** (App Store, até 100, separadas por vírgula, sem espaço):
`remo,remo indoor,ergômetro,rowing,ranking,academia,treino,recorde,Itajaí,Santa Catarina`

**Descrição** (App Store, até 4000):

```
O Studio Remo Game é o ranking oficial de remo indoor do Studio Remo, em Itajaí (SC).

A cada teste no remo ergômetro, o professor lança o seu tempo e o ranking se atualiza na hora: no seu celular e no telão da academia.

RANKING
• 500m, 1.000m e Best time
• Separado por sexo e faixa etária, ou no geral
• Pódio, recorde da casa e quanto falta para passar o próximo

MEU PROGRESSO
• Nível e XP que sobem a cada teste e a cada recorde
• Conquistas para desbloquear
• Gráfico com a sua evolução ao longo dos meses
• Histórico de todos os seus testes

AVISOS
Marque "Sou eu" no seu perfil e ligue os avisos: quando o professor lançar um tempo seu, o celular avisa — e comemora quando for recorde pessoal.

CARD DE RECORDE
Bateu recorde? Gere o card e compartilhe no story do Instagram ou no status do WhatsApp.

ÁREA DO PROFESSOR
Os professores entram com o próprio PIN para cadastrar atletas e lançar os tempos. Só entra no ranking o que o professor assina.

Sem cadastro para o atleta: é só abrir e procurar o seu nome. No ranking público aparece só o primeiro nome e a inicial do sobrenome.
```

**Descrição** (Play Store, até 4000): a mesma, sem o bloco AVISOS, porque o app Android é o site em TWA e não tem notificação.

```
O Studio Remo Game é o ranking oficial de remo indoor do Studio Remo, em Itajaí (SC).

A cada teste no remo ergômetro, o professor lança o seu tempo e o ranking se atualiza na hora: no seu celular e no telão da academia.

RANKING
• 500m, 1.000m e Best time
• Separado por sexo e faixa etária, ou no geral
• Pódio, recorde da casa e quanto falta para passar o próximo

MEU PROGRESSO
• Nível e XP que sobem a cada teste e a cada recorde
• Conquistas para desbloquear
• Gráfico com a sua evolução ao longo dos meses
• Histórico de todos os seus testes

CARD DE RECORDE
Bateu recorde? Gere o card e compartilhe no story do Instagram ou no status do WhatsApp.

ÁREA DO PROFESSOR
Os professores entram com o próprio PIN para cadastrar atletas e lançar os tempos. Só entra no ranking o que o professor assina.

Sem cadastro para o atleta: é só abrir e procurar o seu nome. No ranking público aparece só o primeiro nome e a inicial do sobrenome.
```

**Novidades desta versão:** `Primeira versão do app do Studio Remo Game.`

## App Store Connect

**Classificação etária**: responder "Nenhum" / "Não" em tudo → **4+**.

**Privacidade do app** ("rótulo nutricional"). Rastreamento: **Não**.

| Tipo de dado | Para quê | Vinculado à pessoa? |
|---|---|---|
| Informações de contato → Nome | Funcionalidade do app | Sim |
| Saúde e condicionamento → Condicionamento físico (tempos no ergômetro) | Funcionalidade do app | Sim |
| Outros dados (data de nascimento e sexo, para a categoria) | Funcionalidade do app | Sim |
| Identificadores → ID do dispositivo (código de notificação, só se ligar os avisos) | Funcionalidade do app | Não |

**Acesso para o revisor** (App Review Information → Sign-in required: sim):
- Usuário: `Prof. Demonstração` · Senha: o PIN do arquivo `privado/professor-revisao-lojas.sql`
- Notas (em inglês):

```
Studio Remo Game is the official indoor rowing ranking app of the Studio Remo gym (Itajaí, Brazil). Athletes follow the public ranking and their own progress without an account; coaches log rowing ergometer times in the restricted "Professor" tab.

Native features:
- Push notifications: Progresso tab > choose an athlete > "Sou eu" > "Avisar meus tempos novos". When a coach logs a new time for that athlete, the phone is notified.
- Native share sheet for the record card (Progresso > "Compartilhar meu recorde").
- Haptic feedback when a record is broken. Works offline with the last loaded ranking.

Demo coach login: Professor tab > "Prof. Demonstração" > PIN ____ . Please log times for the demo athlete "Atleta D.".
```

**Criptografia**: usa só HTTPS → `ITSAppUsesNonExemptEncryption = NO` (já está no LEIA-ME do app).

## Play Console

**Acesso ao app**: "Todas ou algumas funcionalidades estão restritas" → instruções: aba Professor → "Prof. Demonstração" → PIN (do arquivo privado). Atleta de teste: "Atleta D.".

**Anúncios**: não contém anúncios.

**Classificação do conteúdo** (questionário IARC): categoria "Todos os outros tipos de app"; violência, sexo, linguagem, drogas, apostas: não; interação entre usuários: não; compartilha localização: não → **Livre**.

**Público-alvo**: marcar **13 a 15, 16 a 17 e 18+** (não marcar menores de 13: aí o app cairia nas regras de app infantil).

**Segurança dos dados**:
- Coleta ou compartilha dados? **Sim, coleta.** Compartilha com terceiros? **Não** (o Supabase é operador, não conta como compartilhamento).
- Criptografado em trânsito: **Sim**. A pessoa pode pedir para apagar os dados: **Sim** (pelo e-mail da política).

| Categoria | Tipo | Coletado | Obrigatório? | Para quê |
|---|---|---|---|---|
| Informações pessoais | Nome | Sim | Sim | Funcionalidade do app |
| Informações pessoais | Outras informações (data de nascimento, sexo) | Sim | Sim | Funcionalidade do app |
| Saúde e condicionamento físico | Informações de condicionamento físico (tempos) | Sim | Sim | Funcionalidade do app |

(O app Android é o site em TWA e não tem avisos, então não coleta ID do dispositivo.)

**Apps de saúde** (declaração): marcar **Atividade física e condicionamento** — o app registra tempos de treino; não é app médico.

**Pacote Android**: `privado/android/Studio Remo Game.aab` (TWA gerado no PWABuilder em 09/12/2026, versão 1.0.0, código 1). A chave de upload e as senhas estão na mesma pasta, fora do Git. Ativar o *Play App Signing* no primeiro upload e depois copiar a impressão SHA-256 da "chave de assinatura do app" (Configuração → Integridade do app) para `.well-known/assetlinks.json`, junto da que já está lá. Sem isso o app abre com barra de endereço.

**Imagens**: ícone `prints/play-store/icone-512.png`, destaque `prints/play-store/destaque-1024x500.png`, prints de celular `prints/play-store/1..5`.

**Conta pessoal x organização**: conta de organização (com D-U-N-S) não precisa do teste fechado de 12 testadores por 14 dias.
