import type { NextRequest } from "next/server";
import { synthAudio } from "@/lib/audio-synth";

/** GET /api/video/audio/<sfx-whoosh|sfx-pop> — synthesized, copyright-free WAV. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/video/audio/[name]">) {
  const { name } = await ctx.params;
  const buf = synthAudio(name);
  if (!buf) return Response.json({ error: "없는 오디오입니다." }, { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "audio/wav", "Content-Length": String(buf.length), "Cache-Control": "public, max-age=86400", "Accept-Ranges": "none" },
  });
}
