# App da App Store (Capacitor)

O app do iPhone é **o mesmo site**, com os arquivos dentro do app e alguns recursos do celular
que a Apple pede para não recusar o app como "só um site" (regra 4.2 da revisão):

| No app | Como |
|---|---|
| Compartilhar o card de recorde | Folha de compartilhar do iPhone (`@capacitor/share` + `@capacitor/filesystem`), com "Salvar imagem" |
| Vibração quando um recorde cai | `@capacitor/haptics` (no Safari o iPhone não vibra) |
| **Aviso "lançaram um tempo seu"** | Quem marca "Sou eu" no Meu progresso pode ligar os avisos (`@capacitor/push-notifications` + `supabase/functions/avisar-tempo`) |
| Abre sem internet | Os arquivos já estão no app; os dados vêm do Supabase e ficam guardados no aparelho |

O `assets/app.js` descobre sozinho que está no app (`window.Capacitor`) e então: esconde o aviso
"Instale o app", esconde o telão (TV), usa os plugins acima. No navegador nada muda.

O Android vai pela Play Store como **TWA** (gerado no pwabuilder.com a partir do site), não por aqui.

---

## 1. Primeira vez no Mac

Precisa: Xcode atualizado, Node 20+ e a conta Apple Developer (se o `cap add ios` pedir CocoaPods: `brew install cocoapods`).

```bash
cd app
npm install
npm run site            # copia o site para app/www
npx cap add ios         # cria a pasta app/ios (vai para o Git)
npm run icones          # ícone e tela de abertura a partir de app/recursos/
npx cap sync ios
npx cap open ios        # abre no Xcode
```

### No Xcode (target **App**)

1. **Signing & Capabilities** → Team = conta da empresa; Bundle Identifier `br.com.studioremo.game`.
2. **+ Capability → Push Notifications**.
3. **Info** (Info.plist), adicionar:
   - `NSPhotoLibraryAddUsageDescription` = `Para salvar o card do seu recorde nas Fotos.`
     (sem isso o app fecha quando alguém toca em "Salvar imagem" no compartilhar)
   - `ITSAppUsesNonExemptEncryption` = `NO` (o app só usa HTTPS; evita a pergunta de exportação a cada envio)
4. **General** → Deployment Info: só iPhone, só Retrato (o app é feito para celular em pé).
5. `App/AppDelegate.swift`: colar os dois métodos abaixo dentro da classe (é o que entrega o código do aparelho para o plugin de avisos):

```swift
func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
}

func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
}
```

Rodar num iPhone de verdade (o simulador não recebe avisos de verdade).

## 2. Ligar os avisos no Supabase (uma vez)

1. **Banco**: rodar `supabase/migracoes/2026-12-02-avisos-do-app.sql` no SQL Editor.
2. **Chave da Apple**: developer.apple.com → Certificates, IDs & Profiles → **Keys** → `+` → marcar *Apple Push Notifications service (APNs)* → baixar o `AuthKey_XXXXXXXXXX.p8` (só dá para baixar uma vez; guardar fora do Git). Anotar o **Key ID** e o **Team ID** (canto de cima da página).
3. **Função**: com a Supabase CLI logada no projeto:

```bash
supabase functions deploy avisar-tempo --no-verify-jwt
SEGREDO="$(openssl rand -hex 24)"; echo "$SEGREDO"   # guardar: vai também no webhook (passo 4)
supabase secrets set AVISO_SEGREDO="$SEGREDO" APNS_KEY_ID=XXXXXXXXXX APNS_TEAM_ID=YYYYYYYYYY
supabase secrets set APNS_CHAVE_P8="$(cat ~/Downloads/AuthKey_XXXXXXXXXX.p8)"
# enquanto testa rodando pelo Xcode (não TestFlight): supabase secrets set APNS_AMBIENTE=sandbox
supabase secrets list   # confere (mostra só o resumo, não o valor)
```

4. **Gatilho**: Supabase → Database → **Webhooks** → Create:
   - Table `tempos`, evento **Insert**
   - Type **Supabase Edge Functions** → `avisar-tempo`, método POST
   - HTTP Headers: `x-aviso-segredo` = o valor do `$SEGREDO` do passo 3
5. **Teste**: no app, Meu progresso → escolher um atleta → "Sou eu" → "Avisar meus tempos novos" → permitir. Lançar um tempo para ele
   na Área do professor (outro aparelho). O aviso chega em segundos. Logs em Edge Functions → avisar-tempo → Logs.

Quando for para TestFlight/loja: **apagar** o segredo `APNS_AMBIENTE` (ou pôr `production`). Código de aparelho do
Xcode é "sandbox" e da loja é "produção": se estiver trocado, a Apple responde `BadDeviceToken` e a função apaga o código.

## 3. Mandar para a App Store

1. App Store Connect → Apps → `+` → iOS, nome "Remo Game" (ou "Studio Remo Game"), bundle `br.com.studioremo.game`, SKU `studio-remo-game`.
2. No Xcode: Product → **Archive** → Distribute App → App Store Connect. Cai no **TestFlight** primeiro: testar ali.
3. Ficha da versão: textos, prints e respostas dos formulários prontos em [`lojas/FICHA.md`](../lojas/FICHA.md) e `lojas/prints/app-store/`. Resumo:
   - Prints de iPhone 6,9" (1290×2796): já gerados em `lojas/prints/app-store/` (refazer com `node lojas/gerar-prints.mjs`).
   - Descrição, palavras-chave (remo, remo indoor, ergômetro, ranking, Itajaí…), categoria **Esportes**.
   - URL de suporte e **URL da política de privacidade**: `https://<domínio>/privacidade.html`.
   - **Privacidade do app**: nome, condicionamento físico (tempos) e outros dados vinculados à pessoa; ID do dispositivo não vinculado (avisos). Sem rastreamento. Tabela completa na FICHA.
   - Classificação etária: questionário todo "Não" → 4+.
4. **Notas para o revisor** (App Review Information), com o login de demonstração (ver `privado/professor-revisao-lojas.sql`, que **não** vai pro Git; rodar o bloco ABRIR antes de enviar):

> Studio Remo Game is the official ranking app of the Studio Remo indoor rowing gyms (Itajaí, Navegantes and Balneário Camboriú, Brazil). Athletes follow the public ranking and their own progress; coaches log rowing ergometer times in the restricted "Área do professor".
> Native features: push notifications when a coach logs a new time for you (Meu progresso → choose an athlete → "Sou eu" → "Avisar meus tempos novos"), native share sheet for the record card, haptic feedback on new records, offline access.
> Demo coach login: tap "Professor" → "Prof. Demonstração" → PIN ____. Please log times for the athlete "Atleta D." (demo athlete).

5. Enviar para revisão. Se voltar com 4.2 ("Minimum Functionality"), responder no Resolution Center explicando os recursos nativos acima e reenviar.

## Atualizar o app depois

Mudou o site (`index.html`, `assets/`)? O iPhone só recebe numa versão nova:
`npm run ios` → subir o número da versão/build no Xcode → Archive → enviar. (Os dados do ranking continuam ao vivo, sem atualizar o app.)
