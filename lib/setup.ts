import { exaoneChat, ExaoneError, extractJson, type ChatMessage } from "./exaone";
import type { SetupForm, SetupRequest } from "./setup-types";
import { getTemplate } from "./templates/data";
import type { Slide } from "./templates/types";

const SYSTEM = `너는 AI 프레젠테이션 도구의 기획 에이전트다. 사용자가 만들 자료의 개요를 쓰기 전에, 방향을 정하기 위해 사용자에게 물어볼 객관식 질문을 만든다.

규칙:
- 반드시 JSON 객체 하나만 출력한다. 설명, 마크다운, 코드 블록은 쓰지 않는다.
- 스키마: {"docType": string, "title": string, "ack": string, "questions": [{"label": string, "question": string, "options": [string, string, string]}]}
- docType: 자료 종류를 나타내는 2~6자 명사. 예: 제안서, 수업 자료, 보고서, 소개 자료, 발표 자료.
- title: 대화 제목. 사용자의 주제를 다듬은 30자 이내의 구.
- ack: 사용자에게 건네는 첫 응답 한 문장. "<작성 언어> <docType>로 진행할게요. 먼저 몇 가지만 여쭤볼게요." 형식을 따른다.
- questions: 3~4개. 주제에 꼭 맞는 구체적인 질문이어야 한다. 대상·종류·범위, 설득하려는 상대와 핵심 메시지, 근거 자료, 분량·톤 중에서 결과물을 가장 크게 바꾸는 것을 고른다. 각 질문은 "?"로 끝난다.
- label: 질문이 다루는 항목을 2~8자로 요약한 이름(예: "키오스크 종류", "핵심 메시지", "근거 자료").
- options: 질문마다 정확히 3개. 서로 겹치지 않고 주제에 특화된 선택지여야 하며 각 25자 이내다. 가장 일반적인 선택을 첫 번째에 둔다. "기타"는 넣지 않는다(화면이 자동으로 추가한다).
- 질문, 선택지, ack는 모두 작성 언어로 쓴다.

예시 입력: 주제: 대학교 내 무인키오스크 입점 제안서
예시 출력: {"docType":"제안서","title":"대학교 내 무인키오스크 입점 제안서","ack":"한국어 제안서로 진행할게요. 먼저 몇 가지만 여쭤볼게요.","questions":[{"label":"키오스크 종류","question":"어떤 무인키오스크인가요?","options":["식음료(커피·스낵·간편식)","무인 편의점·생활용품","서비스형(인쇄·증명서·충전 등)"]},{"label":"핵심 메시지","question":"이 제안서로 학교(심사자)에게 가장 먼저 설득하고 싶은 것은?","options":["학생 편의 향상과 수요 근거","임대료·수수료 등 학교 수익","운영 안정성과 관리 부담 최소화"]},{"label":"근거 자료","question":"제안서에 담을 근거 자료는 어느 정도인가요?","options":["설문·유동인구 등 수요 데이터","타 대학 도입 사례 비교","간단한 정성적 설명 위주"]}]}`;

export const SLIDE_KIND: Record<Slide["type"], string> = {
  cover: "표지",
  bullets: "핵심 요점",
  cards: "카드 비교",
  stats: "핵심 수치",
  chart: "차트",
  table: "표",
  timeline: "일정",
  quote: "인용",
  closing: "마무리",
};

function describeRequest(req: SetupRequest): string {
  const lines = [`주제: ${req.prompt}`, `작성 언어: ${req.language ?? "한국어"}`];
  if (req.format) lines.push(`형식: ${req.format}`);
  if (req.cards) lines.push(`카드(슬라이드) 수: ${req.cards}장`);
  const t = req.template ? getTemplate(req.template) : undefined;
  if (t) {
    lines.push(
      `사용할 템플릿: "${t.title}" (${t.category}) — ${t.description}`,
      `템플릿 슬라이드 구성: ${t.slides.map((s) => SLIDE_KIND[s.type]).join(" → ")}`,
      "템플릿은 디자인과 구성만 빌려 쓰는 것이다. 질문은 템플릿의 원래 주제가 아니라 사용자의 주제에 맞춘다.",
    );
  }
  return lines.join("\n");
}

function buildMessages(req: SetupRequest): ChatMessage[] {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: describeRequest(req) },
  ];
  if (req.previous && req.feedback) {
    messages.push(
      { role: "assistant", content: JSON.stringify(req.previous) },
      {
        role: "user",
        content: `사용자 추가 요청: ${req.feedback}\n이 요청을 반영해 질문을 다시 만들어 같은 스키마의 JSON으로만 답해라. ack에는 무엇을 반영했는지 한 문장으로 쓴다.`,
      },
    );
  }
  return messages;
}

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Validate and tidy the model's JSON; throws if it is unusable. */
function normalize(raw: unknown, req: SetupRequest): SetupForm {
  const r = (raw ?? {}) as Record<string, unknown>;
  const questions = (Array.isArray(r.questions) ? r.questions : [])
    .map((q, i) => {
      const item = (q ?? {}) as Record<string, unknown>;
      const options = (Array.isArray(item.options) ? item.options : [])
        .map((o) => clip(o, 60))
        .filter((o) => o && !/^기타/.test(o));
      return {
        id: `q${i + 1}`,
        label: clip(item.label, 16) || undefined,
        question: clip(item.question, 120),
        options: [...new Set(options)].slice(0, 4),
      };
    })
    .filter((q) => q.question && q.options.length >= 2)
    .slice(0, 5);
  if (questions.length < 2) throw new Error("too few usable questions");

  return {
    docType: clip(r.docType, 12) || "발표 자료",
    title: clip(r.title, 60) || req.prompt.slice(0, 60),
    ack: clip(r.ack, 160) || "먼저 몇 가지만 여쭤볼게요.",
    questions,
  };
}

export async function generateSetupForm(req: SetupRequest): Promise<SetupForm> {
  const messages = buildMessages(req);
  // one retry when the reply is not usable JSON; API errors are not retried (daily quota is small)
  for (let attempt = 0; ; attempt++) {
    const reply = await exaoneChat(messages);
    try {
      return normalize(extractJson(reply), req);
    } catch {
      if (attempt >= 1) throw new ExaoneError("EXAONE 응답을 질문 양식으로 해석하지 못했습니다.", 502);
    }
  }
}
