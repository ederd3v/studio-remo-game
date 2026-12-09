// Studio Remo Game — avisar-tempo (Supabase Edge Function)
//
// Quando um professor lança um tempo, o Database Webhook da tabela `tempos` (INSERT) chama esta
// função, que manda a notificação para os iPhones que seguem aquele atleta ("Sou eu" + "Me avisar"
// no app). O texto e a lista de aparelhos vêm do banco: public.aviso_do_tempo(id).
//
// Segredos (Supabase → Edge Functions → Secrets), NUNCA no Git:
//   AVISO_SEGREDO   texto aleatório; o webhook manda no cabeçalho x-aviso-segredo
//   APNS_KEY_ID     ID da chave de notificação (Apple Developer → Keys)
//   APNS_TEAM_ID    Team ID da conta Apple
//   APNS_CHAVE_P8   conteúdo inteiro do arquivo AuthKey_XXXX.p8
//   APNS_BUNDLE_ID  (opcional) padrão br.com.studioremo.game
//   APNS_AMBIENTE   (opcional) "sandbox" enquanto testa pelo Xcode; TestFlight e loja usam produção
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY o próprio Supabase já entrega para a função.
//
// Publicar: supabase functions deploy avisar-tempo --no-verify-jwt   (quem protege é o AVISO_SEGREDO)
// Passo a passo completo: app/LEIA-ME.md

import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5";

const env = (k: string) => Deno.env.get(k) ?? "";
const BUNDLE = env("APNS_BUNDLE_ID") || "br.com.studioremo.game";
const APNS = env("APNS_AMBIENTE") === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";

const banco = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// a Apple aceita o mesmo token de acesso por até 1 h (e recusa se trocar a cada envio): renova a cada 40 min
let acesso = { jwt: "", em: 0 };
async function tokenApple(): Promise<string> {
  if (acesso.jwt && Date.now() - acesso.em < 40 * 60_000) return acesso.jwt;
  const chave = await importPKCS8(env("APNS_CHAVE_P8").replace(/\\n/g, "\n"), "ES256");
  const jwt = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: env("APNS_KEY_ID") })
    .setIssuer(env("APNS_TEAM_ID")).setIssuedAt().sign(chave);
  acesso = { jwt, em: Date.now() };
  return jwt;
}

type Aviso = { atleta: string; titulo: string; corpo: string; aparelhos: { token: string; plataforma: string }[] };

async function mandarParaIphone(token: string, aviso: Aviso): Promise<"ok" | "esquecer" | "falhou"> {
  const r = await fetch(`${APNS}/3/device/${token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${await tokenApple()}`,
      "apns-topic": BUNDLE,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    },
    body: JSON.stringify({ aps: { alert: { title: aviso.titulo, body: aviso.corpo }, sound: "default" }, atleta: aviso.atleta }),
  });
  if (r.ok) return "ok";
  const motivo = await r.text();
  // 410 = app apagado do celular; BadDeviceToken = código inválido/de outro ambiente
  if (r.status === 410 || /BadDeviceToken|DeviceTokenNotForTopic|Unregistered/.test(motivo)) return "esquecer";
  console.error("APNs", r.status, motivo);
  return "falhou";
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("método", { status: 405 });
  if (!env("AVISO_SEGREDO") || req.headers.get("x-aviso-segredo") !== env("AVISO_SEGREDO")) {
    return new Response("proibido", { status: 401 });
  }
  // corpo do Database Webhook: { type: "INSERT", table: "tempos", record: { id, ... } }
  const evento = await req.json().catch(() => null);
  const id = evento?.type === "INSERT" && evento?.table === "tempos" ? evento.record?.id : null;
  if (!id) return Response.json({ ignorado: true });

  const { data: aviso, error } = await banco.rpc("aviso_do_tempo", { p_tempo: id });
  if (error) { console.error("aviso_do_tempo", error); return new Response("banco", { status: 500 }); }
  if (!aviso || !aviso.aparelhos.length) return Response.json({ enviados: 0 });

  let enviados = 0;
  for (const ap of (aviso as Aviso).aparelhos) {
    if (ap.plataforma !== "ios") continue; // Android (TWA) ainda não tem avisos
    const res = await mandarParaIphone(ap.token, aviso as Aviso);
    if (res === "ok") enviados++;
    else if (res === "esquecer") await banco.rpc("esquecer_aparelho", { p_aparelho: ap.token });
  }
  return Response.json({ enviados });
});
