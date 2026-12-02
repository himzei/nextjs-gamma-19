// Server-only client for LG AI Research's K-EXAONE chat completions API (OpenAI-compatible).
// Docs: https://docs.exaone.ai/en/docs/k-exaone-2.5 — the key never leaves the server.

const ENDPOINT = "https://api.exaone.ai/v1/chat/completions";
const DEFAULT_MODEL = "k-exaone_v2.5";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

type Options = {
  maxTokens?: number;
  reasoningEffort?: "low" | "high" | "max";
  timeoutMs?: number;
  /** Aborts the upstream call too, e.g. when the browser disconnects. */
  signal?: AbortSignal;
};

export class ExaoneError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function hasExaoneKey() {
  return Boolean(process.env.EXAONE_API_KEY);
}

async function call(messages: ChatMessage[], opts: Options, stream: boolean): Promise<Response> {
  const key = process.env.EXAONE_API_KEY;
  if (!key) throw new ExaoneError("EXAONE_API_KEY가 설정되지 않았습니다.", 500);

  // Generous by default: K-EXAONE always reasons first, and a busy API can take minutes.
  // (Node fetch waits at most 300 s for response headers, so non-streaming calls stay below that.)
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 240_000);
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.EXAONE_MODEL || DEFAULT_MODEL,
        messages,
        // max_tokens includes the (always-on) reasoning tokens
        max_tokens: opts.maxTokens ?? 4096,
        reasoning_effort: opts.reasoningEffort ?? "low",
        temperature: 1.0,
        top_p: 0.95,
        stream,
      }),
      signal: opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout,
      cache: "no-store",
    });
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === "TimeoutError";
    throw new ExaoneError(timedOut ? "EXAONE 응답 시간이 초과되었습니다. 서버가 붐빌 수 있으니 잠시 후 다시 시도해 주세요." : "EXAONE에 연결하지 못했습니다.", 504);
  }

  if (!res.ok) {
    const message =
      res.status === 401
        ? "EXAONE API 키가 올바르지 않습니다."
        : res.status === 429
          ? "EXAONE 사용 한도를 초과했습니다. 잠시 후 다시 시도해 주세요."
          : `EXAONE 요청이 실패했습니다. (HTTP ${res.status})`;
    throw new ExaoneError(message, res.status === 429 ? 429 : 502);
  }
  return res;
}

export async function exaoneChat(messages: ChatMessage[], opts: Options = {}): Promise<string> {
  const res = await call(messages, opts, false);
  const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
  const choice = data.choices?.[0];
  const content = choice?.message?.content?.trim();
  if (!content) {
    throw new ExaoneError(
      choice?.finish_reason === "length" ? "EXAONE 응답이 길이 제한에 걸려 잘렸습니다." : "EXAONE 응답이 비어 있습니다.",
      502,
    );
  }
  return content;
}

export type StreamPart = { reasoning?: string; content?: string; finish?: string };

/**
 * Streaming call. Errors before the first byte throw ExaoneError (so callers can still answer
 * with a proper status); afterwards the generator yields reasoning / answer deltas as they arrive.
 */
export async function exaoneStream(messages: ChatMessage[], opts: Options = {}): Promise<AsyncGenerator<StreamPart>> {
  const res = await call(messages, opts, true);
  if (!res.body) throw new ExaoneError("EXAONE 응답이 비어 있습니다.", 502);
  const body = res.body;

  return (async function* () {
    const reader = body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") return;
          let chunk: { choices?: { delta?: { content?: string; reasoning_content?: string }; finish_reason?: string }[] };
          try {
            chunk = JSON.parse(data);
          } catch {
            continue;
          }
          const choice = chunk.choices?.[0];
          if (!choice) continue;
          yield {
            reasoning: choice.delta?.reasoning_content || undefined,
            content: choice.delta?.content || undefined,
            finish: choice.finish_reason || undefined,
          };
        }
      }
    } finally {
      reader.releaseLock();
    }
  })();
}

/** Pull the first JSON object out of a model reply (tolerates ```json fences and stray prose). */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in reply");
  return JSON.parse(text.slice(start, end + 1));
}
