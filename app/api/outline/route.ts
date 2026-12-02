import { NextResponse, type NextRequest } from "next/server";
import { ExaoneError, exaoneStream, hasExaoneKey } from "@/lib/exaone";
import { buildOutlineMessages } from "@/lib/outline";
import type { OutlineEvent, OutlineRequest } from "@/lib/outline-types";
import { LANGUAGES } from "@/lib/setup-types";

/**
 * POST /api/outline — streams a K-EXAONE outline as NDJSON events:
 * {"type":"thinking"} while the model reasons, {"type":"text","delta"} for outline text, then done/error.
 */
export async function POST(req: NextRequest) {
  if (!hasExaoneKey()) return NextResponse.json({ error: "EXAONE_API_KEY가 설정되지 않았습니다." }, { status: 500 });

  let body: Partial<OutlineRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
  const setup = body.setup ?? ({} as OutlineRequest["setup"]);
  const prompt = str(setup.prompt, 2000);
  const answers = (Array.isArray(body.answers) ? body.answers : [])
    .map((x) => ({ q: str(x?.q, 200), a: str(x?.a, 300) }))
    .filter((x): x is { q: string; a: string } => Boolean(x.q && x.a))
    .slice(0, 8);
  if (!prompt || answers.length === 0) {
    return NextResponse.json({ error: "주제와 방향 설정 답변이 필요합니다." }, { status: 400 });
  }

  const request: OutlineRequest = {
    setup: {
      prompt,
      template: str(setup.template, 80),
      format: str(setup.format, 20),
      cards: Number.isInteger(setup.cards) ? setup.cards : undefined,
      language: LANGUAGES.find((l) => l === setup.language) ?? "한국어",
    },
    docType: str(body.docType, 12) ?? "발표 자료",
    answers,
    previous: str(body.previous, 6000),
    feedback: str(body.feedback, 1000),
  };

  let parts: Awaited<ReturnType<typeof exaoneStream>>;
  try {
    parts = await exaoneStream(buildOutlineMessages(request), {
      maxTokens: 8192,
      timeoutMs: 420_000,
      signal: req.signal,
    });
  } catch (e) {
    const status = e instanceof ExaoneError ? e.status : 502;
    return NextResponse.json({ error: e instanceof ExaoneError ? e.message : "개요를 만들지 못했습니다." }, { status });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // the browser may have gone away (stop button, navigation): writing then must not throw
      const emit = (ev: OutlineEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));
        } catch {}
      };
      const close = () => {
        try {
          controller.close();
        } catch {}
      };
      let thinking = false;
      let wrote = false;
      try {
        for await (const p of parts) {
          if (p.reasoning && !thinking && !wrote) {
            thinking = true;
            emit({ type: "thinking" });
          }
          if (p.content) {
            wrote = true;
            emit({ type: "text", delta: p.content });
          }
          if (p.finish === "length") {
            emit({ type: "error", message: "개요가 길이 제한에 걸려 중간에 끊겼습니다." });
            close();
            return;
          }
        }
        emit(wrote ? { type: "done" } : { type: "error", message: "EXAONE 응답이 비어 있습니다." });
      } catch {
        if (!req.signal.aborted) emit({ type: "error", message: "개요를 받는 중에 연결이 끊겼습니다." });
      }
      close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
