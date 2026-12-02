// Server-only: slide-video jobs. Captured layers and narration are stored under .video-jobs/<id>/,
// served back through /api/video/jobs/<id>/files/<name>, and rendered to MP4 with Remotion.

import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { synthesize, TtsError } from "./tts";
import { type AudioTrack, type Layer, type TrackSource, type VideoJob, type VideoProps, type VideoSlide } from "./video-types";

const ROOT = path.join(process.cwd(), ".video-jobs");
const ID = /^[a-f0-9]{12}$/;
const NAME = /^[\w.-]{1,80}$/;

export const jobDir = (id: string) => (ID.test(id) ? path.join(ROOT, id) : null);
export function jobFile(id: string, name: string) {
  const dir = jobDir(id);
  return dir && NAME.test(name) ? path.join(dir, name) : null;
}
const fileUrl = (id: string, name: string) => `/api/video/jobs/${id}/files/${name}`;

/* ------------------------------------------------------------------ music list */

export const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac)$/i;
export const MUSIC_DIR = path.join(process.cwd(), "public", "audio", "bgm");

/** A safe file name for public/audio/bgm (letters of any script, digits, space . _ -). */
export function musicFileName(name: string) {
  const ext = AUDIO_EXT.exec(name)?.[0].toLowerCase();
  if (!ext) return null;
  const base = name
    .slice(0, -ext.length)
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} ._-]+/gu, "_")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 80);
  return base ? base + ext : null;
}

/** Sidecar "<file>.source.json": the YouTube video an uploaded file belongs to. */
const sourceFile = (f: string) => path.join(MUSIC_DIR, `${f}.source.json`);

async function readTrackSource(f: string): Promise<TrackSource | null> {
  try {
    const s = JSON.parse(await readFile(sourceFile(f), "utf8"));
    return typeof s?.title === "string" && typeof s?.url === "string" ? s : null;
  } catch {
    return null;
  }
}

export async function writeTrackSource(f: string, s: TrackSource) {
  await writeFile(sourceFile(f), JSON.stringify(s));
}

/** The music files in public/audio/bgm (uploaded from the dialog or put there by hand). */
export async function musicTracks(): Promise<AudioTrack[]> {
  let files: string[] = [];
  try {
    files = (await readdir(MUSIC_DIR)).filter((f) => musicFileName(f) === f.normalize("NFC")).sort();
  } catch {}
  return [
    ...(await Promise.all(
      files.map(async (f): Promise<AudioTrack> => {
        const source = await readTrackSource(f);
        return {
          id: `file:${f}`,
          label: source?.title ?? f.replace(AUDIO_EXT, ""),
          src: `/api/video/music/${encodeURIComponent(f)}`,
          note: source ? "YouTube" : "내 음악",
          source: source ?? undefined,
        };
      }),
    )),
  ];
}

/* ------------------------------------------------------------------ create */

export type SlideInput = {
  base: string;
  frame: string;
  image?: Layer;
  texts: Layer[];
  narration?: string;
};

function decodeDataUrl(url: string): { buf: Buffer; ext: string } {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!m) throw new Error("bad image");
  return { buf: Buffer.from(m[2], "base64"), ext: m[1] === "png" ? "png" : "jpg" };
}

export async function createJob(input: { slides: SlideInput[]; voice: string; rate: number; narrate: boolean }): Promise<VideoJob> {
  const id = randomUUID().replace(/-/g, "").slice(0, 12);
  const dir = path.join(ROOT, id);
  await mkdir(dir, { recursive: true });
  const warnings: string[] = [];

  const save = async (name: string, dataUrl: string) => {
    const { buf, ext } = decodeDataUrl(dataUrl);
    await writeFile(path.join(dir, `${name}.${ext}`), buf);
    return fileUrl(id, `${name}.${ext}`);
  };

  const slides: VideoSlide[] = [];
  for (const [i, s] of input.slides.entries()) {
    slides.push({
      base: await save(`s${i}-base`, s.base),
      frame: await save(`s${i}-frame`, s.frame),
      image: s.image && { ...s.image, src: await save(`s${i}-image`, s.image.src) },
      texts: await Promise.all(s.texts.map(async (t, k) => ({ ...t, src: await save(`s${i}-t${k}`, t.src) }))),
    });
  }

  // narration, a few at a time
  if (input.narrate) {
    let failed: string | null = null;
    const queue = input.slides.map((s, i) => ({ i, text: s.narration?.trim() ?? "" })).filter((x) => x.text);
    const worker = async () => {
      for (let job = queue.shift(); job && !failed; job = queue.shift()) {
        try {
          const { wav, seconds } = await synthesize(job.text, input.voice, input.rate);
          const name = `s${job.i}-voice.wav`;
          await writeFile(path.join(dir, name), wav);
          slides[job.i].narration = { src: fileUrl(id, name), seconds };
        } catch (e) {
          failed = e instanceof TtsError ? e.message : "음성을 만들지 못했습니다.";
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (failed) warnings.push(`내레이션을 만들지 못해 음성 없이 준비했어요: ${failed}`);
    if (failed) for (const s of slides) delete s.narration;
  }

  const job: VideoJob = { id, slides, warnings };
  await writeFile(path.join(dir, "job.json"), JSON.stringify(job));
  return job;
}

export async function readJob(id: string): Promise<VideoJob | null> {
  const dir = jobDir(id);
  if (!dir) return null;
  try {
    return JSON.parse(await readFile(path.join(dir, "job.json"), "utf8"));
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ render */

export type RenderState =
  | { state: "idle" }
  | { state: "preparing"; step: string }
  | { state: "rendering"; progress: number; frames?: string }
  | { state: "done"; size: number }
  | { state: "error"; error: string };

const g = globalThis as typeof globalThis & {
  __videoRenders?: Map<string, RenderState>;
  __videoBundle?: Promise<string>;
  __videoBundleVersion?: number;
};
const renders = (g.__videoRenders ??= new Map());

export function renderState(id: string): RenderState {
  const s = renders.get(id);
  if (s) return s;
  const out = jobFile(id, "video.mp4");
  return out && existsSync(out) ? { state: "done", size: 0 } : { state: "idle" };
}

/** Newest change time of the files the composition is built from. */
async function compositionVersion() {
  const files = [
    ...(await readdir(path.join(process.cwd(), "remotion"))).map((f) => path.join(process.cwd(), "remotion", f)),
    path.join(process.cwd(), "lib", "video-types.ts"),
  ];
  const times = await Promise.all(files.map((f) => stat(f).then((s) => s.mtimeMs, () => 0)));
  return Math.max(...times);
}

/** Bundle the Remotion project (webpack; a few seconds), again whenever its sources change. */
async function remotionBundle() {
  const version = await compositionVersion();
  if (g.__videoBundleVersion !== version) {
    g.__videoBundle = undefined;
    g.__videoBundleVersion = version;
  }
  g.__videoBundle ??= (async () => {
    const { bundle } = await import("@remotion/bundler");
    return bundle({ entryPoint: path.join(process.cwd(), "remotion", "index.ts") });
  })().catch((e) => {
    g.__videoBundle = undefined;
    throw e;
  });
  return g.__videoBundle;
}

export function startRender(id: string, props: VideoProps) {
  const cur = renders.get(id);
  if (cur && (cur.state === "preparing" || cur.state === "rendering")) return;
  const out = jobFile(id, "video.mp4")!;
  renders.set(id, { state: "preparing", step: "렌더러 준비 중" });

  void (async () => {
    try {
      const { ensureBrowser, renderMedia, selectComposition } = await import("@remotion/renderer");
      renders.set(id, { state: "preparing", step: "렌더링용 브라우저 준비 중 (처음 한 번은 내려받아요)" });
      await ensureBrowser();
      renders.set(id, { state: "preparing", step: "영상 구성 묶는 중" });
      const serveUrl = await remotionBundle();
      const inputProps = props as unknown as Record<string, unknown>;
      const composition = await selectComposition({ serveUrl, id: "DeckVideo", inputProps });
      renders.set(id, { state: "rendering", progress: 0 });
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        outputLocation: out,
        inputProps,
        onProgress: ({ progress, renderedFrames }) =>
          renders.set(id, { state: "rendering", progress, frames: `${renderedFrames}/${composition.durationInFrames}` }),
      });
      const { size } = await import("node:fs/promises").then((fs) => fs.stat(out));
      renders.set(id, { state: "done", size });
    } catch (e) {
      console.error("[video] render failed", e);
      renders.set(id, { state: "error", error: (e as Error).message?.split("\n")[0]?.slice(0, 300) || "영상을 만들지 못했습니다." });
    }
  })();
}
