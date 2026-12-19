import { createClient } from "@supabase/supabase-js";

const TABLE = "chat_history";
let client; // di-cache selama isolate Worker hidup

function getClient(env) {
  if (!client) {
    client = createClient(env.SUPABASE_URL, env.SUPABASE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

// Ambil N pesan terakhir, format siap pakai untuk Gemini (role: "user" / "model")
export async function getHistory(env, userId, limit = 20) {
  const { data, error } = await getClient(env)
    .from(TABLE)
    .select("role, content")
    .eq("user_id", userId)
    .order("id", { ascending: false })
    .limit(limit);

  if (error) throw error;

  const rows = (data ?? []).reverse();
  while (rows.length && rows[0].role !== "user") rows.shift(); // konteks harus diawali "user"

  return rows.map((r) => ({ role: r.role, parts: [{ text: r.content }] }));
}

// messages: [{ role: "user" | "model", content: "..." }]
export async function saveMessages(env, userId, messages) {
  const rows = messages.map((m) => ({
    user_id: userId,
    role: m.role,
    content: m.content,
  }));
  const { error } = await getClient(env).from(TABLE).insert(rows);
  if (error) throw error;
}

// Hapus seluruh memori satu pengirim
export async function clearHistory(env, userId) {
  const { error, count } = await getClient(env)
    .from(TABLE)
    .delete({ count: "exact" })
    .eq("user_id", userId);
  if (error) throw error;
  return count ?? 0;
}
