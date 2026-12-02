// Server-only: text-to-image through Pollinations (https://pollinations.ai).
// Works without a key (slower model, small watermark); set POLLINATIONS_API_KEY for the
// better model without the watermark. The key never leaves the server.

import { exaoneChat, type ChatMessage } from "./exaone";

const ENDPOINT = "https://image.pollinations.ai/prompt/";

export function hasPollinationsKey() {
  return Boolean(process.env.POLLINATIONS_API_KEY);
}

export class ImageGenError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// The free tier allows about one request at a time per client: run them one after another.
let queue: Promise<unknown> = Promise.resolve();
/** Keyless use: one picture every 45 s per IP (the service answers 402 FREE_LIMIT otherwise). */
const FREE_GAP = 46_000;
let nextFreeAt = 0;

function wait(ms: number, signal?: AbortSignal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });
}

function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

export async function generateImage(opts: { prompt: string; width: number; height: number; seed: number; signal?: AbortSignal }) {
  const key = process.env.POLLINATIONS_API_KEY;
  const params = new URLSearchParams({
    width: String(opts.width),
    height: String(opts.height),
    seed: String(opts.seed),
    nologo: "true",
    safe: "true",
    enhance: "false",
  });
  if (key) params.set("model", process.env.POLLINATIONS_MODEL || "flux");

  return serial(async () => {
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      // without a key the free tier allows one picture every ~45 s per IP: wait for the slot
      if (!key) await wait(nextFreeAt - Date.now(), opts.signal);
      if (opts.signal?.aborted) throw new ImageGenError("요청이 취소되었습니다.", 499);
      try {
        const timeout = AbortSignal.timeout(150_000);
        res = await fetch(ENDPOINT + encodeURIComponent(opts.prompt) + "?" + params, {
          headers: key ? { Authorization: `Bearer ${key}` } : {},
          signal: opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout,
          cache: "no-store",
        });
      } catch (e) {
        const timedOut = e instanceof DOMException && e.name === "TimeoutError";
        throw new ImageGenError(timedOut ? "이미지 생성 시간이 초과되었습니다." : "이미지 생성 서버에 연결하지 못했습니다.", 504);
      }
      if (!key) nextFreeAt = Date.now() + FREE_GAP;
      if (res.status !== 402 || key) break;
      // free limit hit anyway (e.g. another app on this IP): wait as long as the service says, once
      const info = await res.text().catch(() => "");
      const after = Number(/Retry after (\d+)s/i.exec(info)?.[1] ?? 45);
      nextFreeAt = Date.now() + (after + 1) * 1000;
    }
    if (!res) throw new ImageGenError("이미지를 만들지 못했습니다.", 502);
    if (res.status === 402) {
      throw new ImageGenError(
        key ? "Pollinations 크레딧이 부족합니다." : "무료 이미지 생성 한도(45초에 1장)에 걸렸어요. 잠시 후 다시 시도해 주세요.",
        429,
      );
    }
    if (!res.ok) {
      throw new ImageGenError(
        res.status === 429 ? "이미지 생성 요청이 너무 많아요. 잠시 후 다시 시도해 주세요." : `이미지를 만들지 못했습니다. (HTTP ${res.status})`,
        res.status === 429 ? 429 : 502,
      );
    }
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) throw new ImageGenError("이미지 생성 서버가 이미지가 아닌 응답을 보냈습니다.", 502);
    return { body: await res.arrayBuffer(), type };
  });
}

/** Ask EXAONE to turn a (Korean) description + slide context into one English image prompt. */
export async function improvePrompt(input: { prompt: string; context?: string; style?: string }) {
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: [
        "You write prompts for a text-to-image model that makes pictures for presentation slides.",
        "Reply with ONE English prompt only: no quotes, no explanations, no line breaks, 25-60 words.",
        "Describe the subject, composition, setting, lighting and color concretely.",
        "The picture must not contain any text, letters, numbers, logos or UI with words.",
        "If the user's description is empty, invent a fitting picture from the slide context.",
        "If a style is given, keep the prompt consistent with it but do not repeat it word for word.",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `Description: ${input.prompt || "(empty)"}`,
        input.context ? `Slide context: ${input.context}` : "",
        input.style ? `Style: ${input.style}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
  const reply = await exaoneChat(messages, { maxTokens: 3000 });
  return reply
    .replace(/^["'`\s]+|["'`\s]+$/g, "")
    .replace(/\s*\n+\s*/g, " ")
    .slice(0, 900);
}
