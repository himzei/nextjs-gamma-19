/**
 * POST JSON and feed each NDJSON event to `onEvent`. Resolves on {"type":"done"},
 * throws on {"type":"error"}, HTTP errors, or a stream that ends early.
 */
export async function streamEvents<E extends { type: string }>(
  url: string,
  body: unknown,
  onEvent: (e: E) => void,
  signal: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new Error("서버에 연결하지 못했습니다.");
  }
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `요청이 실패했습니다. (HTTP ${res.status})`);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as E & { message?: string };
      if (event.type === "error") throw new Error(event.message ?? "요청이 실패했습니다.");
      onEvent(event);
      if (event.type === "done") return;
    }
  }
  throw new Error("응답을 받는 중에 연결이 끊겼습니다.");
}
