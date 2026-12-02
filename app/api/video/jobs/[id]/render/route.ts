import type { NextRequest } from "next/server";
import { musicTracks, readJob, renderState, startRender } from "@/lib/video-jobs";
import { buildProps, DEFAULT_OPTIONS, type VideoOptions } from "@/lib/video-types";

/** POST /api/video/jobs/<id>/render {options} — start rendering the MP4 (poll GET /api/video/jobs/<id>). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/video/jobs/[id]/render">) {
  const { id } = await ctx.params;
  const job = await readJob(id);
  if (!job) return Response.json({ error: "영상 작업을 찾을 수 없어요. 미리보기를 다시 만들어 주세요." }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { options?: Partial<VideoOptions> };
  const o = body.options ?? {};
  const options: VideoOptions = {
    motion: o.motion === "dynamic" ? "dynamic" : "soft",
    transition: o.transition === "slide" || o.transition === "zoom" ? o.transition : "fade",
    bgm: typeof o.bgm === "string" ? o.bgm : DEFAULT_OPTIONS.bgm,
    bgmVolume: typeof o.bgmVolume === "number" ? o.bgmVolume : DEFAULT_OPTIONS.bgmVolume,
    sfx: o.sfx !== false,
  };
  // the headless browser that renders the video loads the layers from this server
  startRender(id, buildProps(job, options, await musicTracks(), req.nextUrl.origin));
  return Response.json(renderState(id));
}
