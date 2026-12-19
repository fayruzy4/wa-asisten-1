const DEFAULT_GRAPH_VERSION = "v27.0";
const MAX_LEN = 4000; // batas WhatsApp 4096 karakter per pesan teks
const BSUID_REGEX = /^[A-Za-z]{2}\.[A-Za-z0-9]+$/; // contoh: BR.1A2B3C...

export function isBsuid(id) {
  return BSUID_REGEX.test(String(id));
}

function splitMessage(text, max = MAX_LEN) {
  const chunks = [];
  let rest = String(text).trim();

  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = rest.lastIndexOf(" ", max);
    if (cut < max / 2) cut = max;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

// recipient = nomor HP (format internasional tanpa +) atau BSUID
export async function sendText(env, recipient, text) {
  const version = env.GRAPH_API_VERSION || DEFAULT_GRAPH_VERSION;
  const url = `https://graph.facebook.com/${version}/${env.PHONE_NUMBER_ID}/messages`;

  for (const chunk of splitMessage(text)) {
    const payload = {
      messaging_product: "whatsapp",
      type: "text",
      text: { preview_url: false, body: chunk },
    };

    if (isBsuid(recipient)) payload.recipient = recipient;
    else payload.to = recipient;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      throw new Error(`WhatsApp API ${res.status}: ${detail}`);
    }
  }
}
