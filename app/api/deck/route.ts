import { NextResponse, type NextRequest } from "next/server";
import {
  buildDeckMessages,
  fallbackSlide,
  findImage,
  JsonObjectScanner,
  normalizeSlide,
  parseLoose,
} from "@/lib/deck";
import { planFromSlide, planLayouts, type PlannedSlide } from "@/lib/deck-plan";
import type { DeckEvent, DeckRequest } from "@/lib/deck-types";
import { ExaoneError, exaoneStream, hasExaoneKey } from "@/lib/exaone";
import type { Outline } from "@/lib/outline-types";
import { LANGUAGES } from "@/lib/setup-types";
import { getTemplate, TEMPLATES } from "@/lib/templates/data";
import type { Img, Slide } from "@/lib/templates/types";

const MAX_SLIDES = 15;
/** Typical length of one slide's JSON, for the progress estimate before the first one is done. */
const TYPICAL_SLIDE_CHARS = 420;

/**
 * POST /api/deck — K-EXAONE writes the slides of the chosen template's layouts, streamed as NDJSON:
 * start → thinking → (progress | slide)* → done. Pass `revise` to rewrite a single slide.
 */
export async function POST(req: NextRequest) {
  if (!hasExaoneKey()) return NextResponse.json({ error: "EXAONE_API_KEY가 설정되지 않았습니다." }, { status: 500 });

  let body: Partial<DeckRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const s = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
  const setup = body.setup ?? ({} as DeckRequest["setup"]);
  const prompt = s(setup.prompt, 2000);
  const outline: Outline = {
    title: s(body.outline?.title, 120) ?? "",
    cards: (Array.isArray(body.outline?.cards) ? body.outline.cards : [])
      .map((c) => ({
        title: s(c?.title, 120) ?? "",
        bullets: (Array.isArray(c?.bullets) ? c.bullets : []).map((b) => s(b, 200)).filter((b): b is string => Boolean(b)).slice(0, 6),
      }))
      .filter((c) => c.title)
      .slice(0, MAX_SLIDES),
  };
  if (!prompt || outline.cards.length === 0) {
    return NextResponse.json({ error: "주제와 플랜이 필요합니다." }, { status: 400 });
  }

  const template = getTemplate(s(setup.template, 80) ?? "") ?? TEMPLATES[0];
  const request: DeckRequest = {
    setup: { prompt, template: template.slug, language: LANGUAGES.find((l) => l === setup.language) ?? "한국어" },
    docType: s(body.docType, 12) ?? "발표 자료",
    answers: (Array.isArray(body.answers) ? body.answers : [])
      .map((a) => ({ q: s(a?.q, 200) ?? "", a: s(a?.a, 300) ?? "" }))
      .filter((a) => a.q && a.a)
      .slice(0, 8),
    outline,
  };

  // which slides to write, and with which layout
  let plan: PlannedSlide[];
  let targets: number[];
  let keepImage: Img | undefined;
  const revise = body.revise;
  if (revise) {
    const index = Number(revise.index);
    const current = revise.current as Slide | undefined;
    const instruction = s(revise.instruction, 600);
    if (!Number.isInteger(index) || index < 0 || index >= 60 || !current?.type || !instruction) {
      return NextResponse.json({ error: "수정할 슬라이드 정보가 올바르지 않습니다." }, { status: 400 });
    }
    plan = [];
    plan[index] = planFromSlide(current);
    targets = [index];
    keepImage = "image" in current ? current.image : undefined;
    request.revise = { index, instruction, current };
  } else {
    plan = planLayouts(template, outline.cards.length);
    targets = plan.map((_, i) => i);
  }

  let parts: Awaited<ReturnType<typeof exaoneStream>>;
  try {
    parts = await exaoneStream(buildDeckMessages(request, plan), {
      maxTokens: Math.min(4000 + targets.length * 700, 16000),
      timeoutMs: 300_000,
      signal: req.signal,
    });
  } catch (e) {
    const status = e instanceof ExaoneError ? e.status : 502;
    return NextResponse.json({ error: e instanceof ExaoneError ? e.message : "슬라이드를 만들지 못했습니다." }, { status });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // the browser may have gone away (stop button, navigation): writing then must not throw
      const emit = (ev: DeckEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));
        } catch {}
      };
      const close = () => {
        try {
          controller.close();
        } catch {}
      };

      emit({
        type: "start",
        template: { slug: template.slug, title: template.title },
        theme: template.theme,
        layouts: plan.map((p) => p.layout),
      });

      const scanner = new JsonObjectScanner();
      const written = new Set<number>();
      const usedPhotos = new Set<string>();
      let lengths = 0;
      let thinking = false;
      let lastProgress = 0;
      const nextTarget = () => targets.find((t) => !written.has(t));

      const finish = async (index: number, raw: Record<string, unknown> | null) => {
        const p = plan[index];
        const card = outline.cards[index];
        let image = keepImage;
        if (!image && p.image) image = await findImage(typeof raw?.imageQuery === "string" ? raw.imageQuery : "", usedPhotos);
        const slide = raw ? normalizeSlide(raw, p, card, outline, image) : fallbackSlide(p, card, outline, image);
        if (slide.type !== p.layout) console.warn(`[deck] slide ${index}: ${p.layout} fell back to ${slide.type}`, raw ?? "(unparsable)");
        written.add(index);
        emit({ type: "slide", index, slide });
      };

      try {
        for await (const part of parts) {
          if (part.reasoning && !thinking && scanner.pending === 0 && written.size === 0) {
            thinking = true;
            emit({ type: "thinking" });
          }
          if (part.content) {
            for (const json of scanner.push(part.content)) {
              const target = nextTarget();
              if (target === undefined) break;
              const raw = parseLoose(json);
              const i = Number(raw?.i);
              const index = Number.isInteger(i) && targets.includes(i) && !written.has(i) ? i : target;
              lengths += json.length;
              await finish(index, raw);
            }
            const target = nextTarget();
            if (target !== undefined && scanner.pending - lastProgress >= 60) {
              lastProgress = scanner.pending;
              const avg = written.size ? lengths / written.size : TYPICAL_SLIDE_CHARS;
              emit({ type: "progress", index: target, ratio: Math.min(scanner.pending / avg, 0.95) });
            }
            if (scanner.pending === 0) lastProgress = 0;
          }
          if (part.finish === "length") break;
        }
        // anything the model skipped (or cut off) is built from the plan itself
        for (const t of targets) if (!written.has(t)) await finish(t, null);
        emit({ type: "done" });
      } catch {
        if (!req.signal.aborted) emit({ type: "error", message: "슬라이드를 받는 중에 연결이 끊겼습니다." });
      }
      close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
