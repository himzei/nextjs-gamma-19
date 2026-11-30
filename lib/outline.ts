import type { ChatMessage } from "./exaone";
import { clampCards, type OutlineRequest } from "./outline-types";
import { SLIDE_KIND } from "./setup";
import { getTemplate } from "./templates/data";

export function buildOutlineMessages(req: OutlineRequest): ChatMessage[] {
  const cards = clampCards(req.setup.cards);
  const language = req.setup.language ?? "한국어";

  const system = `너는 AI 프레젠테이션 도구의 기획 에이전트다. 사용자의 주제와 방향 설정 답변을 바탕으로 ${req.docType}의 개요를 작성한다.

출력 형식 — 이 형식 외의 텍스트, 설명, 코드 블록은 절대 쓰지 않는다:
# 전체 제목
## 카드 제목
- 요점
- 요점
## 카드 제목
- 요점
> 개요를 어떤 순서와 의도로 구성했는지 설명하는 한 문장

규칙:
- 카드("## ")는 정확히 ${cards}장이다.
- 카드 제목은 그 카드의 내용을 요약한 구체적인 제목이다(예: "캠퍼스 식음료 수요, 숫자로 보기"). "표지", "차트", "표", "일정" 같은 형식 이름을 제목으로 쓰지 않는다.
- 카드마다 요점("- ") 2~4개. 요점은 40자 이내의 구체적인 내용으로 쓰고, "차트로 시각화" 같은 표현 방법 설명은 쓰지 않는다.
- 첫 카드는 표지(제목과 한 줄 소개), 마지막 카드는 결론 또는 요청 사항이다.
- 방향 설정 답변을 모든 카드에 반영한다. 답변과 어긋나는 내용은 넣지 않는다.
- 확인되지 않은 수치나 사실을 지어내지 않는다. 숫자가 필요한 자리는 "[수치 입력]"처럼 자리 표시를 쓴다.
- 마지막 줄은 "> "로 시작하는 한 문장으로, 구성 의도와 [ ] 자리 표시를 채워야 한다는 안내를 담는다(예: "> 수요 근거를 앞에 두고 설치·운영·조건 순으로 이어지게 구성했어요. 수치처럼 직접 가지고 계신 정보는 [ ]로 비워 뒀어요.").
- 모든 내용은 ${language}로 쓴다.`;

  const lines = [`주제: ${req.setup.prompt}`, `자료 종류: ${req.docType}`, `형식: ${req.setup.format ?? "프레젠테이션"}`, `카드 수: ${cards}장`];
  const t = req.setup.template ? getTemplate(req.setup.template) : undefined;
  if (t) {
    lines.push(
      `디자인 템플릿 "${t.title}"의 카드 배치 흐름: ${t.slides.map((s) => SLIDE_KIND[s.type]).join(" → ")}`,
      "배치 흐름은 각 카드에 어떤 종류의 내용을 담을지 참고만 한다. 이 단어들을 카드 제목으로 쓰지 말고, 내용은 사용자의 주제로 쓴다.",
    );
  }
  lines.push("", "방향 설정 답변:", ...req.answers.map((x) => `- ${x.q} → ${x.a}`));

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    { role: "user", content: lines.join("\n") },
  ];
  if (req.previous && req.feedback) {
    messages.push(
      { role: "assistant", content: req.previous },
      {
        role: "user",
        content: `사용자 수정 요청: ${req.feedback}\n요청을 반영해 개요 전체를 같은 형식으로 다시 써라. 카드 수는 요청에 따로 언급이 없으면 ${cards}장을 유지한다.`,
      },
    );
  }
  return messages;
}
