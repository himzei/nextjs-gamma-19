import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { MUSIC_DIR, musicFileName, musicTracks, writeTrackSource } from "@/lib/video-jobs";

const MAX = 40 * 1024 * 1024;

/** GET /api/video/music — the music list (built-in + uploaded). */
export async function GET() {
  return Response.json({ music: await musicTracks() }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/video/music (multipart, field "file") — add a music file the user downloaded
 * (e.g. from the YouTube Audio Library) to public/audio/bgm. Returns the new list and the track id.
 */
export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "파일을 받지 못했어요." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "파일을 골라 주세요." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "40MB보다 큰 파일은 올릴 수 없어요." }, { status: 413 });
  const name = musicFileName(file.name);
  if (!name) return Response.json({ error: "mp3 · wav · ogg · m4a · aac 파일만 올릴 수 있어요." }, { status: 415 });

  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = String.fromCharCode(...head);
  const looksAudio = ascii.startsWith("ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) || ascii.startsWith("RIFF") || ascii.startsWith("OggS") || ascii.slice(4, 8) === "ftyp";
  if (!looksAudio) return Response.json({ error: "오디오 파일이 아닌 것 같아요." }, { status: 415 });

  await mkdir(MUSIC_DIR, { recursive: true });
  await writeFile(path.join(MUSIC_DIR, name), Buffer.from(await file.arrayBuffer()));

  // the YouTube track this file was picked for (shown as its label and used for the credit line)
  const str = (k: string, max: number) => {
    const v = form.get(k);
    return typeof v === "string" ? v.trim().slice(0, max) : "";
  };
  const url = str("sourceUrl", 200);
  if (/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,20}$/.test(url)) {
    await writeTrackSource(name, {
      title: str("sourceTitle", 200) || name,
      channel: str("sourceChannel", 120),
      url,
      license: str("sourceLicense", 20) === "creativeCommon" ? "creativeCommon" : "youtube",
    });
  }
  return Response.json({ id: `file:${name}`, music: await musicTracks() });
}
