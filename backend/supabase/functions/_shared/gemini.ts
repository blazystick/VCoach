// Gemini'yi resmi SDK yerine doğrudan REST API ile (fetch) kullanıyoruz,
// çünkü Supabase Edge Functions Deno üzerinde çalışır ve bu şekilde
// hiçbir ek bağımlılık gerekmeden, Node SDK uyumluluk sorunu olmadan çalışır.

const API_BASE = "https://generativelanguage.googleapis.com";
const MODEL = "gemini-2.0-flash";

function apiKey(): string {
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY tanımlı değil (supabase secrets).");
  return key;
}

const ANALYSIS_PROMPT = `
Sen tecrübeli bir Valorant koçusun. Sana bir oyuncunun maç/klip videosu veriliyor.
Videoyu izle ve SADECE geçerli JSON döndür, başka hiçbir açıklama veya markdown ekleme.

Eğer video Valorant oyun görüntüsü değilse, çok karanlık/bozuk/kısa ise ya da
oyuncunun oynayışını değerlendirmeye yetecek kadar içerik yoksa:
{
  "sufficient": false,
  "reason": "Videonun neden yetersiz olduğunu kısa ve net şekilde açıkla (Türkçe)."
}

Eğer video yeterliyse, aşağıdaki formatta doldur:
{
  "sufficient": true,
  "summary": "Oyuncunun genel performansının 2-3 cümlelik özeti (Türkçe).",
  "key_mistakes": [
    { "title": "Kısa başlık", "detail": "Hatanın ne olduğu ve videoda ne zaman/nerede yaşandığına dair somut açıklama." }
  ],
  "improvement_tips": [
    { "title": "Kısa başlık", "detail": "Oyuncunun bir sonraki maçta uygulayabileceği somut, eyleme geçirilebilir tavsiye." }
  ],
  "strengths": [ "Oyuncunun iyi yaptığı 1-3 şey, kısa maddeler." ]
}

Kurallar:
- En az 2, en fazla 5 "key_mistakes" ver. Genel geçer laflar değil, videodaki somut anlara dayalı, spesifik hatalar olsun (pozisyon alma, crosshair placement, ajan yetisi kullanımı, ekonomi/alım kararı, rotasyon zamanlaması, iletişim, peek açısı gibi).
- Tonun doğrudan, yapıcı ve koç gibi olsun; yapay zeka gibi değil, deneyimli bir insan koç gibi konuş.
- Çıktı yalnızca JSON olmalı.
`;

export type GeminiAnalysis =
  | { sufficient: false; reason: string }
  | {
      sufficient: true;
      summary: string;
      key_mistakes: { title: string; detail: string }[];
      improvement_tips: { title: string; detail: string }[];
      strengths: string[];
    };

/** Resumable upload protokolü ile videoyu Gemini File API'ye yükler. */
async function uploadVideo(bytes: Uint8Array, mimeType: string): Promise<string> {
  const key = apiKey();

  const startRes = await fetch(`${API_BASE}/upload/v1beta/files?key=${key}`, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.length),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ file: { display_name: "match-video" } })
  });

  if (!startRes.ok) {
    throw new Error(`Gemini upload başlatılamadı: ${await startRes.text()}`);
  }

  const uploadUrl = startRes.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("Gemini upload URL alınamadı.");

  const uploadRes = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Length": String(bytes.length),
      "X-Goog-Upload-Offset": "0",
      "X-Goog-Upload-Command": "upload, finalize"
    },
    body: bytes
  });

  if (!uploadRes.ok) {
    throw new Error(`Gemini upload tamamlanamadı: ${await uploadRes.text()}`);
  }

  const fileInfo = await uploadRes.json();
  return fileInfo.file.name as string; // örn. "files/abc123"
}

/** Dosya ACTIVE duruma gelene kadar bekler. */
async function waitUntilActive(fileName: string): Promise<{ uri: string; mimeType: string }> {
  const key = apiKey();

  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${API_BASE}/v1beta/${fileName}?key=${key}`);
    const data = await res.json();

    if (data.state === "ACTIVE") {
      return { uri: data.uri, mimeType: data.mimeType };
    }
    if (data.state === "FAILED") {
      throw new Error("Gemini video işleme başarısız oldu.");
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Gemini video işleme zaman aşımına uğradı.");
}

export async function analyzeVideoBytes(
  bytes: Uint8Array,
  mimeType: string
): Promise<GeminiAnalysis> {
  const key = apiKey();
  const fileName = await uploadVideo(bytes, mimeType);
  const { uri, mimeType: activeMimeType } = await waitUntilActive(fileName);

  const res = await fetch(
    `${API_BASE}/v1beta/models/${MODEL}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { file_data: { file_uri: uri, mime_type: activeMimeType } },
              { text: ANALYSIS_PROMPT }
            ]
          }
        ]
      })
    }
  );

  if (!res.ok) throw new Error(`Gemini analiz isteği başarısız: ${await res.text()}`);

  const data = await res.json();
  const text: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const cleaned = text.trim().replace(/^```json\s*|\s*```$/g, "");

  try {
    return JSON.parse(cleaned) as GeminiAnalysis;
  } catch {
    return { sufficient: false, reason: "Analiz sonucu okunamadı, lütfen tekrar deneyin." };
  }
}

export async function chatAboutAnalysis(
  analysisContext: string,
  history: { role: "user" | "assistant"; content: string }[],
  newMessage: string
): Promise<string> {
  const key = apiKey();

  const contents = [
    ...history.map((h) => ({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.content }]
    })),
    { role: "user", parts: [{ text: newMessage }] }
  ];

  const res = await fetch(
    `${API_BASE}/v1beta/models/${MODEL}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: `Sen deneyimli bir Valorant koçusun. Aşağıdaki maç analizine dayanarak
oyuncunun sorularını doğrudan, kısa ve uygulanabilir şekilde cevapla. Yapay zeka gibi değil,
bir insan koç gibi konuş, emin olmadığın konularda abartılı kesinlik iddia etme.

Maç analiz özeti:
${analysisContext}`
            }
          ]
        },
        contents
      })
    }
  );

  if (!res.ok) throw new Error(`Gemini sohbet isteği başarısız: ${await res.text()}`);

  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "Bir cevap üretilemedi.";
}
