const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3.8-flash";
const TIMEOUT_MS = 10_000; // per key; ctx.waitUntil punya batas waktu terbatas

function extractText(data) {
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("")
    .trim();
}

/**
 * Coba API Key ke-1; jika gagal (429, error lain, timeout) -> ke-2, ke-3, dst.
 * Semua kegagalan hanya dicatat di log Worker, tidak pernah dikirim ke pengguna.
 */
export async function generateWithRotation(env, { systemInstruction, contents }) {
  const keys = (env.GEMINI_KEYS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  if (keys.length === 0) throw new Error("GEMINI_KEYS belum diisi");

  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  const url = `${ENDPOINT}/${model}:generateContent`;

  const payload = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
      // Balasan chat lebih cepat. Jika model yang dipakai menolak, hapus baris ini.
      thinkingConfig: { thinkingLevel: "low" },
    },
  };

  for (let i = 0; i < keys.length; i++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": keys[i],
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        console.warn(`[geminiRouter] key #${i + 1} gagal: HTTP ${res.status} ${detail}`);
        continue;
      }

      const text = extractText(await res.json());
      if (text) return text;

      console.warn(`[geminiRouter] key #${i + 1} mengembalikan respons kosong`);
    } catch (err) {
      console.warn(`[geminiRouter] key #${i + 1} error:`, err?.message ?? err);
    }
  }

  throw new Error("Semua API Key Gemini gagal digunakan");
}
