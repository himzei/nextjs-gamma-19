import type { NextRequest } from "next/server";
import { improvePrompt } from "@/lib/ai-image";
import { ExaoneError, hasExaoneKey } from "@/lib/exaone";

/** POST /api/ai-image/prompt {prompt, context?, style?} → {prompt}: an English image prompt written by EXAONE. */
export async function POST(req: NextRequest) {
  if (!hasExaoneKey()) return Response.json({ error: "EXAONE_API_KEY가 설정되지 않았습니다." }, { status: 500 });
  let body: { prompt?: unknown; context?: unknown; style?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const prompt = str(body.prompt, 1000);
  const context = str(body.context, 600);
  if (!prompt && !context) return Response.json({ error: "프롬프트를 입력해 주세요." }, { status: 400 });

  try {
    const out = await improvePrompt({ prompt, context, style: str(body.style, 200) });
    if (!out) throw new ExaoneError("EXAONE 응답이 비어 있습니다.", 502);
    return Response.json({ prompt: out });
  } catch (e) {
    const status = e instanceof ExaoneError ? e.status : 502;
    return Response.json({ error: e instanceof ExaoneError ? e.message : "프롬프트를 개선하지 못했습니다." }, { status });
  }
}
