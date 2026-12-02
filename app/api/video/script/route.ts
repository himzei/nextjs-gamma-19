import type { NextRequest } from "next/server";
import { ExaoneError, exaoneChat, extractJson, hasExaoneKey } from "@/lib/exaone";

/**
 * POST /api/video/script {title, slides: string[]} → {scripts: string[]}
 * EXAONE writes a short spoken narration for every slide (slides = each slide's text).
 */
export async function POST(req: NextRequest) {
  if (!hasExaoneKey()) return Response.json({ error: "EXAONE_API_KEY가 설정되지 않았습니다." }, { status: 500 });
  let body: { title?: unknown; slides?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const title = typeof body.title === "string" ? body.title.slice(0, 120) : "";
  const slides = Array.isArray(body.slides) ? body.slides.filter((s): s is string => typeof s === "string").map((s) => s.slice(0, 700)).slice(0, 40) : [];
  if (!slides.length) return Response.json({ error: "슬라이드가 없습니다." }, { status: 400 });

  const messages = [
    {
      role: "system" as const,
      content: [
        "너는 발표 영상의 내레이션 작가다. 슬라이드마다 소리 내어 읽을 대본을 쓴다.",
        "- 슬라이드 하나당 1~3문장, 60~160자. 자연스러운 존댓말 구어체.",
        "- 슬라이드 글을 그대로 읽지 말고 핵심을 풀어서 말한다. 기호·괄호·이모지·마크다운을 쓰지 않는다.",
        "- [ ]로 비워 둔 자리 표시는 읽지 말고 자연스럽게 건너뛴다.",
        "- 첫 슬라이드는 인사와 주제 소개, 마지막 슬라이드는 마무리 인사로 끝낸다.",
        '- 응답은 JSON 하나만: {"scripts":["슬라이드1 대본","슬라이드2 대본",...]} 개수는 슬라이드 수와 같아야 한다.',
      ].join("\n"),
    },
    {
      role: "user" as const,
      content: `발표 제목: ${title}\n\n${slides.map((s, i) => `[슬라이드 ${i + 1}]\n${s}`).join("\n\n")}`,
    },
  ];

  try {
    const reply = await exaoneChat(messages, { maxTokens: Math.min(3000 + slides.length * 400, 12000) });
    const data = extractJson(reply) as { scripts?: unknown };
    const scripts = Array.isArray(data.scripts) ? data.scripts.map((s) => (typeof s === "string" ? s.trim() : "")) : [];
    if (!scripts.some(Boolean)) throw new ExaoneError("EXAONE 응답을 대본으로 해석하지 못했습니다.", 502);
    return Response.json({ scripts: slides.map((_, i) => scripts[i] ?? "") });
  } catch (e) {
    const status = e instanceof ExaoneError ? e.status : 502;
    return Response.json({ error: e instanceof ExaoneError ? e.message : "대본을 만들지 못했습니다." }, { status });
  }
}
