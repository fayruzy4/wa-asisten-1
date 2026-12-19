import { routeMessage } from "./switchboard.js";

export default {
  async fetch(request, env, ctx) {
    if (request.method === "GET") return handleVerification(request, env);
    if (request.method === "POST") return handleIncoming(request, env, ctx);
    return new Response("Method Not Allowed", { status: 405 });
  },
};

// Verifikasi webhook dari Meta (GET)
function handleVerification(request, env) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && token === env.VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  if (!mode) return new Response("Bot WhatsApp aktif ✅", { status: 200 });
  return new Response("Forbidden", { status: 403 });
}

// Pesan masuk (POST): balas 200 OK secepatnya, proses di latar belakang
async function handleIncoming(request, env, ctx) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  if (body?.object !== "whatsapp_business_account") {
    return new Response("Not Found", { status: 404 });
  }

  ctx.waitUntil(processWebhook(body, env));
  return new Response("OK", { status: 200 });
}

async function processWebhook(body, env) {
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;

      // Notifikasi status (sent/delivered/read) tidak punya "messages" -> diabaikan
      if (!Array.isArray(value?.messages)) continue;

      for (const msg of value.messages) {
        try {
          // "from" = nomor HP, atau BSUID jika pengguna memakai username
          const sender = msg.from || msg.user_id;
          if (!sender) continue;

          const contact = (value.contacts ?? []).find(
            (c) =>
              (msg.from && c.wa_id === msg.from) ||
              (msg.user_id && c.user_id === msg.user_id)
          );

          await routeMessage(
            {
              sender,
              messageId: msg.id,
              type: msg.type,
              text: msg.type === "text" ? msg.text?.body ?? "" : "",
              name: contact?.profile?.name ?? "",
            },
            env
          );
        } catch (err) {
          console.error("Gagal memproses pesan:", err);
        }
      }
    }
  }
}
