import { handleAI } from "./features/ai.js";
import { handleReset } from "./features/reset.js";
import { sendText } from "./utils/whatsapp.js";

// ===== PUSAT SAKLAR: true = aktif, false = nonaktif =====
export const FEATURES = {
  ai: true,    // Obrolan AI (pesan bebas / non-perintah)
  reset: true, // Perintah /reset
};

// Daftar perintah slash -> fitur & handler-nya
// Fitur baru? Cukup tambah di FEATURES, COMMANDS, dan buat file di src/features/
const COMMANDS = {
  "/reset": { feature: "reset", handler: handleReset },
};

// Tipe pesan yang diabaikan diam-diam
const IGNORED_TYPES = new Set(["system", "reaction", "unsupported"]);

export async function routeMessage(message, env) {
  const { sender, type } = message;

  try {
    if (IGNORED_TYPES.has(type)) return;

    if (type !== "text") {
      await sendText(
        env,
        sender,
        "Mohon maaf, saat ini saya hanya dapat memproses pesan teks."
      );
      return;
    }

    const text = message.text.trim();
    if (!text) return;

    let reply;

    if (text.startsWith("/")) {
      const command = text.split(/\s+/)[0].toLowerCase();
      const entry = COMMANDS[command];

      if (entry && FEATURES[entry.feature]) {
        reply = await entry.handler({ ...message, text }, env);
      } else {
        reply = `Mohon maaf, perintah ${command} tidak dikenali atau sedang dinonaktifkan.`;
      }
    } else if (FEATURES.ai) {
      reply = await handleAI({ ...message, text }, env);
    } else {
      return;
    }

    if (reply) await sendText(env, sender, reply);
  } catch (err) {
    console.error("Switchboard error:", err);
    try {
      await sendText(
        env,
        sender,
        "Mohon maaf, terjadi kendala pada layanan. Silakan coba kembali beberapa saat lagi."
      );
    } catch (sendErr) {
      console.error("Gagal mengirim pesan error:", sendErr);
    }
  }
}
