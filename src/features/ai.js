import { generateWithRotation } from "../utils/geminiRouter.js";
import { getHistory, saveMessages } from "../utils/supabase.js";

const HISTORY_LIMIT = 20; // jumlah pesan terakhir yang dijadikan konteks

function buildSystemInstruction() {
  const now = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return [
    "Anda adalah asisten pribadi yang cerdas, rapi, dan dapat diandalkan.",
    "Gunakan bahasa Indonesia yang formal dan sopan pada setiap jawaban.",
    "Jawablah dengan jelas, ringkas, dan langsung ke pokok persoalan.",
    "Format jawaban untuk WhatsApp: gunakan *teks tebal* seperlunya, hindari heading markdown (#) dan tabel.",
    "Jika informasi tidak Anda ketahui atau tidak pasti, sampaikan dengan jujur.",
    `Waktu saat ini: ${now} WIB.`,
  ].join("\n");
}

export async function handleAI(message, env) {
  const history = await getHistory(env, message.sender, HISTORY_LIMIT).catch(
    (err) => {
      console.error("Gagal mengambil riwayat:", err);
      return [];
    }
  );

  const contents = [
    ...history,
    { role: "user", parts: [{ text: message.text }] },
  ];

  const answer = await generateWithRotation(env, {
    systemInstruction: buildSystemInstruction(),
    contents,
  });

  // Simpan setelah Gemini sukses, agar tidak ada pesan "menggantung"
  await saveMessages(env, message.sender, [
    { role: "user", content: message.text },
    { role: "model", content: answer },
  ]).catch((err) => console.error("Gagal menyimpan riwayat:", err));

  return answer;
}
