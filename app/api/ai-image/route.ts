import type { NextRequest } from "next/server";
import { MAX_PROMPT } from "@/lib/ai-image-types";
import { generateImage, ImageGenError } from "@/lib/ai-image";

/**
 * GET /api/ai-image?prompt=&w=&h=&seed= — the generated picture itself (used directly as an
 * <img> src, so slides keep a plain same-origin URL). Same parameters → same picture, so the
 * response is cached for good.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const prompt = (sp.get("prompt") ?? "").trim();
  const int = (v: string | null, lo: number, hi: number, d: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : d;
  };
  if (!prompt || prompt.length > MAX_PROMPT) {
    return Response.json({ error: `프롬프트를 1~${MAX_PROMPT}자로 입력해 주세요.` }, { status: 400 });
  }

  try {
    const img = await generateImage({
      prompt,
      width: int(sp.get("w"), 256, 1536, 1280),
      height: int(sp.get("h"), 256, 1536, 720),
      seed: int(sp.get("seed"), 0, 2 ** 31 - 1, 1),
      signal: req.signal,
    });
    return new Response(img.body, {
      headers: { "Content-Type": img.type, "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (e) {
    const status = e instanceof ImageGenError ? e.status : 502;
    return Response.json({ error: e instanceof ImageGenError ? e.message : "이미지를 만들지 못했습니다." }, { status });
  }
}
