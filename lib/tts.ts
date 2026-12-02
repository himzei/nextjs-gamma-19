// Server-only: Google Cloud Text-to-Speech (REST, API key). The key never leaves the server.
// Enable "Cloud Text-to-Speech API" for the project the key belongs to.

const ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize";
const RATE = 24_000;

export function hasTtsKey() {
  return Boolean(process.env.GOOGLE_TTS_API_KEY);
}

export function defaultVoice() {
  return process.env.GOOGLE_TTS_VOICE || "ko-KR-Neural2-A";
}

export class TtsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Length in seconds of a PCM WAV (reads the fmt and data chunks). */
export function wavSeconds(buf: Buffer) {
  let rate = RATE;
  let blockAlign = 2;
  for (let p = 12; p + 8 <= buf.length; ) {
    const id = buf.toString("ascii", p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    if (id === "fmt ") {
      rate = buf.readUInt32LE(p + 12);
      blockAlign = buf.readUInt16LE(p + 20);
    } else if (id === "data") {
      return Math.min(size, buf.length - p - 8) / (rate * blockAlign);
    }
    p += 8 + size + (size % 2);
  }
  return (buf.length - 44) / (RATE * 2);
}

export async function synthesize(text: string, voice: string, speakingRate = 1): Promise<{ wav: Buffer; seconds: number }> {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) throw new TtsError("GOOGLE_TTS_API_KEY가 설정되지 않았습니다.", 500);
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({
        input: { text: text.slice(0, 1500) },
        voice: { languageCode: voice.split("-").slice(0, 2).join("-"), name: voice },
        audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: RATE, speakingRate },
      }),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch {
    throw new TtsError("Google 음성 합성 서버에 연결하지 못했습니다.", 504);
  }
  if (!res.ok) {
    const info = (await res.json().catch(() => null)) as { error?: { message?: string; status?: string } } | null;
    const why = info?.error?.status ?? "";
    const message =
      res.status === 400 && /API key/i.test(info?.error?.message ?? "")
        ? "Google TTS API 키가 올바르지 않습니다."
        : res.status === 403
          ? "Google Cloud 프로젝트에서 Text-to-Speech API를 사용 설정했는지, 키 제한을 확인해 주세요."
          : res.status === 429
            ? "Google TTS 사용 한도를 초과했습니다."
            : `Google 음성 합성에 실패했습니다. (HTTP ${res.status}${why ? ` ${why}` : ""})`;
    throw new TtsError(message, res.status === 429 ? 429 : 502);
  }
  const data = (await res.json()) as { audioContent?: string };
  if (!data.audioContent) throw new TtsError("Google 음성 합성 응답이 비어 있습니다.", 502);
  const wav = Buffer.from(data.audioContent, "base64");
  return { wav, seconds: wavSeconds(wav) };
}
