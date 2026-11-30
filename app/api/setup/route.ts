import { NextResponse, type NextRequest } from "next/server";
import { ExaoneError, hasExaoneKey } from "@/lib/exaone";
import { generateSetupForm } from "@/lib/setup";
import { LANGUAGES, type SetupForm, type SetupRequest } from "@/lib/setup-types";

/** POST /api/setup — ask K-EXAONE for the "방향 잡기 · 설정" questions for a topic. */
export async function POST(req: NextRequest) {
  if (!hasExaoneKey()) {
    return NextResponse.json({ error: "EXAONE_API_KEY가 설정되지 않았습니다." }, { status: 500 });
  }

  let body: Partial<SetupRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > 2000) {
    return NextResponse.json({ error: "주제를 1~2000자로 입력해 주세요." }, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

  const request: SetupRequest = {
    prompt,
    template: str(body.template, 80),
    format: str(body.format, 20),
    cards: Number.isInteger(body.cards) && body.cards! > 0 && body.cards! <= 60 ? body.cards : undefined,
    language: LANGUAGES.find((l) => l === body.language) ?? "한국어",
    feedback: str(body.feedback, 1000),
    previous: isForm(body.previous) ? body.previous : undefined,
  };

  try {
    return NextResponse.json(await generateSetupForm(request));
  } catch (e) {
    const status = e instanceof ExaoneError ? e.status : 502;
    const message = e instanceof ExaoneError ? e.message : "질문을 만들지 못했습니다.";
    return NextResponse.json({ error: message }, { status });
  }
}

function isForm(v: unknown): v is SetupForm {
  const f = v as SetupForm | undefined;
  return !!f && typeof f.docType === "string" && Array.isArray(f.questions);
}
