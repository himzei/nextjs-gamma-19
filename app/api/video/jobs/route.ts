import type { NextRequest } from "next/server";
import { createJob, type SlideInput } from "@/lib/video-jobs";
import { VOICES } from "@/lib/video-types";

/**
 * POST /api/video/jobs {slides, voice, rate, narrate} → VideoJob
 * Stores the captured slide layers and synthesizes the narration (Google TTS).
 */
export async function POST(req: NextRequest) {
  let body: { slides?: unknown; voice?: unknown; rate?: unknown; narrate?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(v, 0), 100) : 0);
  const layer = (l: unknown) => {
    const o = l as Record<string, unknown> | null;
    if (!o || typeof o.src !== "string" || !o.src.startsWith("data:image/")) return null;
    return { src: o.src, x: num(o.x), y: num(o.y), w: num(o.w), h: num(o.h) };
  };
  const raw = Array.isArray(body.slides) ? body.slides.slice(0, 60) : [];
  const slides: SlideInput[] = [];
  for (const s of raw) {
    const o = s as Record<string, unknown>;
    if (typeof o?.base !== "string" || typeof o?.frame !== "string") return Response.json({ error: "슬라이드 이미지가 없습니다." }, { status: 400 });
    slides.push({
      base: o.base,
      frame: o.frame,
      image: layer(o.image) ?? undefined,
      texts: (Array.isArray(o.texts) ? o.texts : []).map(layer).filter((x): x is NonNullable<typeof x> => Boolean(x)).slice(0, 40),
      narration: typeof o.narration === "string" ? o.narration.slice(0, 1500) : undefined,
    });
  }
  if (!slides.length) return Response.json({ error: "슬라이드가 없습니다." }, { status: 400 });

  const voice = VOICES.find((v) => v.id === body.voice)?.id ?? VOICES[0].id;
  const rate = typeof body.rate === "number" && body.rate >= 0.5 && body.rate <= 2 ? body.rate : 1;

  try {
    return Response.json(await createJob({ slides, voice, rate, narrate: body.narrate === true }));
  } catch (e) {
    console.error("[video] job failed", e);
    return Response.json({ error: "영상 재료를 저장하지 못했습니다." }, { status: 500 });
  }
}
