/*
 * Slide video: types and pure helpers shared by the Next app (dialog, API routes) and the
 * Remotion composition (remotion/). Keep this file free of Next / Node imports.
 */

export const FPS = 30;
export const VIDEO_W = 1920;
export const VIDEO_H = 1080;
/** Length of the transition between two slides. */
export const TRANSITION_SEC = 0.6;

/** A captured picture placed on the slide; x/y/w/h are percentages of the slide. */
export type Layer = { src: string; x: number; y: number; w: number; h: number };

export type VideoSlide = {
  /** Slide background only (opaque). */
  base: string;
  /** Panels, boxes and overlays without text or photo (transparent PNG). */
  frame: string;
  image?: Layer;
  /** Text blocks in reading order. */
  texts: Layer[];
  narration?: { src: string; seconds: number };
};

export type Motion = "soft" | "dynamic";
export type Transition = "fade" | "slide" | "zoom";

export type VideoOptions = {
  motion: Motion;
  transition: Transition;
  /** id from the music list, or "" for none */
  bgm: string;
  bgmVolume: number;
  sfx: boolean;
};

export type VideoProps = {
  slides: (VideoSlide & { seconds: number })[];
  motion: Motion;
  transition: Transition;
  bgm?: { src: string; volume: number };
  sfx?: { whoosh: string; pop: string };
};

export const DEFAULT_OPTIONS: VideoOptions = { motion: "soft", transition: "fade", bgm: "", bgmVolume: 0.18, sfx: true };

/** How long a slide stays: its narration plus breathing room, or enough time to read it. */
export function slideSeconds(s: VideoSlide) {
  const reveal = 0.6 + s.texts.length * 0.25;
  const talk = s.narration ? s.narration.seconds + 0.9 : 0;
  return Math.max(4, reveal + 2.5, talk + 0.4) + TRANSITION_SEC;
}

export function videoFrames(p: Pick<VideoProps, "slides">) {
  const t = Math.round(TRANSITION_SEC * FPS);
  const total = p.slides.reduce((n, s) => n + Math.round(s.seconds * FPS), 0) - t * Math.max(0, p.slides.length - 1);
  return Math.max(total, 1);
}

/** Music the dialog can pick: the files in public/audio/bgm. */
/** Where an uploaded track came from (a YouTube video the user picked), for the credit line. */
export type TrackSource = { title: string; channel: string; url: string; license: "creativeCommon" | "youtube" };
export type AudioTrack = { id: string; label: string; src: string; note?: string; source?: TrackSource };

/** Attribution line for a track picked from YouTube (required for CC BY music). */
export function creditLine(s: TrackSource) {
  return `Music: "${s.title}" by ${s.channel}${s.license === "creativeCommon" ? " (CC BY)" : ""} — ${s.url}`;
}

export const SYNTH_SFX = { whoosh: "/api/video/audio/sfx-whoosh", pop: "/api/video/audio/sfx-pop" };

/** Google Cloud Text-to-Speech voices offered in the dialog. */
export const VOICES = [
  { id: "ko-KR-Neural2-A", label: "한국어 · 여성 A (Neural2)" },
  { id: "ko-KR-Neural2-B", label: "한국어 · 여성 B (Neural2)" },
  { id: "ko-KR-Neural2-C", label: "한국어 · 남성 C (Neural2)" },
  { id: "ko-KR-Wavenet-A", label: "한국어 · 여성 A (WaveNet)" },
  { id: "ko-KR-Wavenet-C", label: "한국어 · 남성 C (WaveNet)" },
  { id: "ko-KR-Wavenet-D", label: "한국어 · 남성 D (WaveNet)" },
  { id: "ko-KR-Standard-A", label: "한국어 · 여성 (Standard)" },
  { id: "ko-KR-Standard-C", label: "한국어 · 남성 (Standard)" },
  { id: "en-US-Neural2-F", label: "English · Female (Neural2)" },
  { id: "en-US-Neural2-D", label: "English · Male (Neural2)" },
] as const;

/** Prepared job as returned by POST /api/video/jobs (URLs are same-origin paths). */
export type VideoJob = { id: string; slides: VideoSlide[]; warnings: string[] };

/** Props for the Player / renderer from a prepared job and the current options. */
export function buildProps(job: Pick<VideoJob, "slides">, o: VideoOptions, tracks: AudioTrack[], origin = ""): VideoProps {
  const abs = (u: string) => (u.startsWith("/") ? origin + u : u);
  const layer = (l: Layer): Layer => ({ ...l, src: abs(l.src) });
  const track = tracks.find((t) => t.id === o.bgm);
  return {
    slides: job.slides.map((s) => ({
      base: abs(s.base),
      frame: abs(s.frame),
      image: s.image && layer(s.image),
      texts: s.texts.map(layer),
      narration: s.narration && { ...s.narration, src: abs(s.narration.src) },
      seconds: slideSeconds(s),
    })),
    motion: o.motion,
    transition: o.transition,
    bgm: track ? { src: abs(track.src), volume: Math.min(Math.max(o.bgmVolume, 0), 1) } : undefined,
    sfx: o.sfx ? { whoosh: abs(SYNTH_SFX.whoosh), pop: abs(SYNTH_SFX.pop) } : undefined,
  };
}
