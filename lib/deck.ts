// Server-only: plans slide layouts from a template and turns EXAONE's JSON into typed slides.
import { LAYOUT_LABEL, type DeckRequest, type Layout } from "./deck-types";
import type { PlannedSlide } from "./deck-plan";
import type { ChatMessage } from "./exaone";
import type { Outline, OutlineCard } from "./outline-types";
import { getPexelsPhotos, hasPexelsKey } from "./pexels";
import type { Img, Slide } from "./templates/types";

/* ------------------------------------------------------------ prompt */

const SCHEMA: Record<Layout, string> = {
  cover:
    '{"i":0,"type":"cover","eyebrow":"머리말 16자 이내","title":"제목 22자 이내, 핵심어 하나만 **로 감싼다","subtitle":"한 줄 소개 40자 이내","meta":"발표자·날짜 등, 모르면 [제안사명] · [제안일] 같은 자리 표시","imageQuery":"사진 검색어(영어 2~4단어)"}',
  bullets:
    '{"i":1,"type":"bullets","title":"20자 이내","intro":"50자 이내","items":[{"title":"14자 이내","body":"45자 이내"}]}  ← items 3개',
  cards:
    '{"i":2,"type":"cards","title":"20자 이내","intro":"50자 이내","cards":[{"title":"12자 이내","body":"40자 이내"}]}  ← cards 3개',
  stats:
    '{"i":3,"type":"stats","title":"20자 이내","intro":"50자 이내","stats":[{"value":"8자 이내","label":"22자 이내"}]}  ← stats 3개. 확인된 수치가 없으면 value에 "[수치]"처럼 자리 표시를 쓴다',
  table:
    '{"i":4,"type":"table","title":"20자 이내","intro":"50자 이내","columns":["열1","열2","열3"],"rows":[["칸","칸","칸"]]}  ← 열 3~4개, 행 3~4개, 각 행의 칸 수 = 열 수. 모르는 값은 "[기재]"',
  timeline:
    '{"i":5,"type":"timeline","title":"20자 이내","intro":"50자 이내","steps":[{"label":"1단계","title":"12자 이내","body":"36자 이내"}]}  ← steps 3~4개',
  quote:
    '{"i":6,"type":"quote","quote":"발표 주체의 핵심 메시지 60자 이내","author":"[제안사명] 같은 자리 표시 또는 \\"오늘의 핵심 메시지\\"","role":"한 줄 부연 40자 이내"}',
  closing:
    '{"i":7,"type":"closing","title":"20자 이내, 핵심어 하나만 **로 감싼다","subtitle":"40자 이내","items":["요청 사항 40자 이내"],"contact":["[담당자 이름·연락처]"]}  ← items 2~3개',
};

function system(req: DeckRequest, layouts: Layout[], language: string) {
  const used = [...new Set(layouts)];
  return `너는 프레젠테이션 작가다. 확정된 플랜(카드별 제목과 요점)과 카드마다 정해진 레이아웃에 맞춰 ${req.docType}의 슬라이드 내용을 쓴다.

출력 형식 — 반드시 지킨다:
- 슬라이드 하나당 JSON 객체 하나를 한 줄에 쓴다(NDJSON). 플랜 순서대로 쓰고, 다른 텍스트나 코드 블록은 쓰지 않는다.
- "i"는 슬라이드 번호(0부터), "type"은 지정된 레이아웃이다.

레이아웃별 형식:
${used.map((l) => `- ${l}: ${SCHEMA[l]}`).join("\n")}
- 사진이 필요한 슬라이드("+사진" 표시)는 "imageQuery"에 그 슬라이드 내용에 맞는 영어 사진 검색어를 넣는다.

규칙:
- 플랜의 제목과 요점을 충실히 살리되, 레이아웃에 맞게 다듬어 발표 자료다운 문장으로 쓴다.
- 지정된 글자 수를 넘기지 않는다. 슬라이드에 들어갈 글이므로 짧고 구체적으로 쓴다.
- 제목의 **강조**는 자연스러운 어순의 제목 안에 이미 있는 단어 하나에만 붙인다. 강조하려고 단어 순서를 바꾸지 않는다.
- 확인되지 않은 수치·사실·사례를 지어내지 않는다. 사용자가 채워야 할 정보는 [ ] 자리 표시로 남긴다.
- 실존 인물의 말을 인용하지 않는다.
- 모든 내용은 ${language}로 쓴다. 단, imageQuery만 영어로 쓴다.`;
}

const cardLine = (i: number, p: PlannedSlide, c: OutlineCard | undefined) =>
  `${i}. [${p.layout}${p.image ? " +사진" : ""} · ${LAYOUT_LABEL[p.layout]}] ${c?.title ?? ""}${c?.bullets.length ? ` — ${c.bullets.join(" / ")}` : ""}`;

export function buildDeckMessages(req: DeckRequest, plan: PlannedSlide[]): ChatMessage[] {
  const language = req.setup.language ?? "한국어";
  const context = [
    `주제: ${req.setup.prompt}`,
    `전체 제목: ${req.outline.title}`,
    "방향 설정:",
    ...req.answers.map((a) => `- ${a.q} → ${a.a}`),
  ];

  if (req.revise) {
    const { index, instruction, current } = req.revise;
    const p = plan[index];
    return [
      { role: "system", content: system(req, [p.layout], language) },
      {
        role: "user",
        content: [
          ...context,
          "",
          `${index}번 슬라이드 하나만 다시 쓴다. 레이아웃은 ${p.layout}${p.image ? " +사진" : ""}로 유지한다.`,
          `현재 내용: ${JSON.stringify({ ...current, image: undefined })}`,
          `수정 요청: ${instruction}`,
          `출력은 "i":${index}인 JSON 한 줄뿐이다.`,
        ].join("\n"),
      },
    ];
  }

  return [
    { role: "system", content: system(req, plan.map((p) => p.layout), language) },
    {
      role: "user",
      content: [...context, "", `슬라이드 ${plan.length}장:`, ...plan.map((p, i) => cardLine(i, p, req.outline.cards[i]))].join("\n"),
    },
  ];
}

/* ------------------------------------------------------------ JSON stream */

/** Collects top-level {...} objects from streamed text, tolerating newlines inside objects. */
export class JsonObjectScanner {
  private depth = 0;
  private inString = false;
  private escaped = false;
  private current = "";

  push(chunk: string): string[] {
    const done: string[] = [];
    for (const ch of chunk) {
      if (this.depth === 0) {
        if (ch === "{") {
          this.depth = 1;
          this.current = "{";
        }
        continue;
      }
      this.current += ch;
      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (ch === "\\") this.escaped = true;
        else if (ch === '"') this.inString = false;
      } else if (ch === '"') this.inString = true;
      else if (ch === "{") this.depth++;
      else if (ch === "}" && --this.depth === 0) {
        done.push(this.current);
        this.current = "";
      }
    }
    return done;
  }

  /** Characters of the object currently being written. */
  get pending() {
    return this.depth > 0 ? this.current.length : 0;
  }
}

/** JSON.parse that forgives trailing commas and smart quotes, which models occasionally emit. */
export function parseLoose(json: string): Record<string, unknown> | null {
  for (const text of [json, json.replace(/,\s*([}\]])/g, "$1").replace(/[“”]/g, '"')]) {
    try {
      const v = JSON.parse(text);
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch {}
  }
  return null;
}

/* ------------------------------------------------------------ normalize */

type Raw = Record<string, unknown>;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const objs = (v: unknown) => list(v).filter((x): x is Raw => Boolean(x) && typeof x === "object");

function fit<T>(items: T[], min: number, max: number, filler: (i: number) => T): T[] {
  const out = items.slice(0, max);
  while (out.length < min) out.push(filler(out.length));
  return out;
}

const bulletsOf = (card?: OutlineCard) => (card?.bullets.length ? card.bullets : ["[내용 입력]"]);

/** A slide built only from the outline card, used when the model's JSON is missing or broken. */
export function fallbackSlide(p: PlannedSlide, card: OutlineCard | undefined, outline: Outline, image?: Img): Slide {
  const title = card?.title || "[제목]";
  const b = bulletsOf(card);
  const sampleImage = "image" in p.sample ? p.sample.image : undefined;
  switch (p.layout) {
    case "cover":
      return {
        type: "cover",
        variant: p.sample.type === "cover" ? p.sample.variant : "image",
        title: outline.title || title,
        subtitle: b[0],
        meta: "[발표자] · [날짜]",
        image: image ?? sampleImage!,
      };
    case "closing":
      return { type: "closing", title, items: b.slice(0, 3), contact: ["[담당자 이름·연락처]"] };
    case "quote":
      return { type: "quote", quote: b[0], author: "오늘의 핵심 메시지", role: title, image: p.image ? (image ?? sampleImage) : undefined };
    default:
      return {
        type: "bullets",
        title,
        items: b.slice(0, 4).map((x) => ({ title: x.slice(0, 40) })),
        image: p.image ? (image ?? sampleImage) : undefined,
      };
  }
}

/** Turn the model's object into a valid Slide of the planned layout (or the fallback). */
export function normalizeSlide(
  raw: Raw,
  p: PlannedSlide,
  card: OutlineCard | undefined,
  outline: Outline,
  image?: Img,
): Slide {
  const title = str(raw.title, 60) || card?.title || "";
  const intro = str(raw.intro, 120) || undefined;
  const sampleImage = "image" in p.sample ? p.sample.image : undefined;
  const fb = () => fallbackSlide(p, card, outline, image);

  switch (p.layout) {
    case "cover": {
      if (!title) return fb();
      return {
        type: "cover",
        variant: p.sample.type === "cover" ? p.sample.variant : "image",
        eyebrow: str(raw.eyebrow, 30) || undefined,
        title,
        subtitle: str(raw.subtitle, 90) || undefined,
        meta: str(raw.meta, 80) || undefined,
        image: image ?? sampleImage!,
      };
    }
    case "bullets": {
      const items = objs(raw.items)
        .map((x) => ({ title: str(x.title, 40), body: str(x.body, 100) || undefined }))
        .filter((x) => x.title);
      if (!title || items.length < 2) return fb();
      return { type: "bullets", title, intro, items: items.slice(0, 4), image: p.image ? (image ?? sampleImage) : undefined };
    }
    case "cards": {
      const cards = objs(raw.cards)
        .map((x) => ({ title: str(x.title, 30), body: str(x.body, 90) }))
        .filter((x) => x.title && x.body);
      if (!title || cards.length < 2) return fb();
      return { type: "cards", title, intro, cards: cards.slice(0, 4) };
    }
    case "stats": {
      const stats = objs(raw.stats)
        .map((x) => ({ value: str(x.value, 12), label: str(x.label, 50) }))
        .filter((x) => x.value && x.label);
      if (!title || stats.length < 2) return fb();
      return { type: "stats", title, intro, stats: stats.slice(0, 4) };
    }
    case "table": {
      // models sometimes send rows as objects ({열: 값}) or "a | b | c" strings
      const cells = (row: unknown): unknown[] =>
        Array.isArray(row)
          ? row
          : row && typeof row === "object"
            ? Object.values(row)
            : typeof row === "string"
              ? row.split(/\s*[|,]\s*/)
              : [];
      const cell = (c: unknown) => (typeof c === "number" ? String(c) : str(c, 40));
      let columns = list(raw.columns).map(cell).filter(Boolean).slice(0, 4);
      const rawRows = list(raw.rows);
      if (columns.length < 2 && rawRows[0] && typeof rawRows[0] === "object" && !Array.isArray(rawRows[0])) {
        columns = Object.keys(rawRows[0] as Raw).slice(0, 4);
      }
      if (!title || columns.length < 2) return fb();
      const rows = rawRows
        .map((r) => fit(cells(r).map((c) => cell(c) || "[기재]"), columns.length, columns.length, () => "[기재]"))
        .filter((r) => r.some((c) => c !== "[기재]"))
        .slice(0, 5);
      if (rows.length < 1) return fb();
      const sample = p.sample.type === "table" ? p.sample : undefined;
      return {
        type: "table",
        title,
        intro,
        columns,
        rows,
        highlightCol: sample?.highlightCol !== undefined && sample.highlightCol < columns.length ? sample.highlightCol : undefined,
      };
    }
    case "timeline": {
      const steps = objs(raw.steps)
        .map((x, i) => ({ label: str(x.label, 16) || `${i + 1}단계`, title: str(x.title, 30), body: str(x.body, 80) }))
        .filter((x) => x.title);
      if (!title || steps.length < 2) return fb();
      return { type: "timeline", title, intro, steps: steps.slice(0, 4) };
    }
    case "quote": {
      const quote = str(raw.quote, 120);
      if (!quote) return fb();
      return {
        type: "quote",
        quote,
        author: str(raw.author, 40) || "오늘의 핵심 메시지",
        role: str(raw.role, 80) || undefined,
        image: p.image ? (image ?? sampleImage) : undefined,
      };
    }
    case "closing": {
      if (!title) return fb();
      const items = list(raw.items).map((x) => str(x, 80)).filter(Boolean).slice(0, 3);
      const contact = list(raw.contact).map((x) => str(x, 50)).filter(Boolean).slice(0, 3);
      return {
        type: "closing",
        title,
        subtitle: str(raw.subtitle, 90) || undefined,
        items: items.length ? items : undefined,
        contact: contact.length ? contact : undefined,
      };
    }
  }
}

/* ------------------------------------------------------------ photos */

/** First unused Pexels photo for the query (landscape preferred); undefined when unavailable. */
export async function findImage(query: string, used: Set<string>): Promise<Img | undefined> {
  if (!query || !hasPexelsKey()) return undefined;
  try {
    const { photos } = await getPexelsPhotos(query, 1);
    const fresh = photos.filter((p) => !used.has(p.id));
    const pick = fresh.find((p) => p.width >= p.height) ?? fresh[0];
    if (!pick) return undefined;
    used.add(pick.id);
    return { src: pick.src.preview, alt: pick.alt || query, credit: pick.photographer };
  } catch {
    return undefined;
  }
}
