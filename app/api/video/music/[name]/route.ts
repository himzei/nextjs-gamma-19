import path from "node:path";
import type { NextRequest } from "next/server";
import { sendFile } from "@/lib/send-file";
import { MUSIC_DIR, musicFileName } from "@/lib/video-jobs";

const TYPES: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", aac: "audio/aac" };

/** GET /api/video/music/<file> — a background music file from public/audio/bgm (also ones added while running). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/video/music/[name]">) {
  const name = decodeURIComponent((await ctx.params).name).normalize("NFC");
  if (musicFileName(name) !== name) return Response.json({ error: "없는 파일입니다." }, { status: 404 });
  return sendFile(req, path.join(MUSIC_DIR, name), TYPES[name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream", {
    "Cache-Control": "no-cache",
  });
}
