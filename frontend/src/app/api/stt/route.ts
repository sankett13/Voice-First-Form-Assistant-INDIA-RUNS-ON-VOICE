/** Speech-to-text through Groq's Whisper. The API key stays on the server. */
import { toAsciiDigits } from "@/engine/validate";
import { groqKey } from "@/server/groq-key";
import { isLang } from "@/i18n/languages";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const MAX_AUDIO_BYTES = 10_000_000;

const EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "mp4",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/mpeg": "mp3",
};

export async function POST(request: Request) {
  const key = groqKey();
  if (!key) return Response.json({ error: "not-configured" }, { status: 503 });

  const mime = (request.headers.get("content-type") ?? "").split(";")[0].trim();
  const extension = EXTENSIONS[mime];
  const audio = await request.arrayBuffer();
  if (!extension || audio.byteLength === 0 || audio.byteLength > MAX_AUDIO_BYTES) {
    return Response.json({ error: "bad-audio" }, { status: 400 });
  }

  // "auto" leaves the language to Whisper and asks it to report what it chose.
  const lang = new URL(request.url).searchParams.get("lang");
  const language = isLang(lang) ? lang : null;

  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime }), `answer.${extension}`);
  form.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3");
  if (language) form.append("language", language);
  form.append("temperature", "0");
  form.append("response_format", "verbose_json");

  let response: Response;
  try {
    response = await fetch(GROQ_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      body: form,
    });
  } catch {
    return Response.json({ error: "unreachable" }, { status: 502 });
  }

  const data = (await response.json().catch(() => ({}))) as {
    text?: string;
    language?: string;
    error?: { message?: string };
  };
  if (!response.ok) {
    console.error("Groq STT failed:", response.status, data.error?.message);
    return Response.json({ error: "upstream" }, { status: 502 });
  }

  return Response.json({
    transcript: toAsciiDigits(data.text ?? "").trim(),
    language: data.language,
  });
}
