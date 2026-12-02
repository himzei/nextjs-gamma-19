import type { NextRequest } from "next/server";
import { sendFile } from "@/lib/send-file";
import { jobFile } from "@/lib/video-jobs";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", wav: "audio/wav", mp4: "video/mp4" };

/** GET /api/video/jobs/<id>/files/<name>[?download=<filename>] — a stored layer, narration or the finished video. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/video/jobs/[id]/files/[name]">) {
  const { id, name } = await ctx.params;
  const file = jobFile(id, name);
  const type = TYPES[name.split(".").pop() ?? ""];
  if (!file || !type) return Response.json({ error: "없는 파일입니다." }, { status: 404 });

  const extra: Record<string, string> = { "Cache-Control": "private, max-age=3600" };
  const download = req.nextUrl.searchParams.get("download");
  if (download) extra["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(download.replace(/[\\/:*?"<>|\r\n]+/g, " ").slice(0, 100))}`;
  return sendFile(req, file, type, extra);
}
