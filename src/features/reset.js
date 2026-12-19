import { clearHistory } from "../utils/supabase.js";

export async function handleReset(message, env) {
  await clearHistory(env, message.sender);
  return "✅ Riwayat percakapan Anda telah dihapus. Ingatan saya kini kembali bersih, silakan memulai percakapan baru.";
}
