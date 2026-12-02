"use client";

import { Player } from "@remotion/player";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Slide, Theme } from "@/lib/templates/types";
import {
  buildProps,
  DEFAULT_OPTIONS,
  FPS,
  VIDEO_H,
  VIDEO_W,
  videoFrames,
  creditLine,
  type AudioTrack,
  type TrackSource,
  type Motion,
  type Transition,
  type VideoJob,
  type VideoOptions,
} from "@/lib/video-types";
import { DeckVideo } from "@/remotion/DeckVideo";
import { safeName } from "../export/render";
import { CloseIcon, SparklesIcon } from "../icons";
import SlideView from "../slides/SlideView";
import { CAPTURE_WIDTH, captureVideoSlides } from "./capture";

type Config = { tts: boolean; voice: string; voices: { id: string; label: string }[]; music: AudioTrack[]; script: boolean; youtube: boolean };
type YtTrack = { id: string; title: string; channel: string; thumb: string; duration: number; license: "creativeCommon" | "youtube"; url: string };

const MOODS: [string, string][] = [
  ["corporate", "발표·기업"],
  ["calm", "잔잔한"],
  ["bright", "밝은"],
  ["tech", "테크"],
  ["emotional", "감성"],
];
/** A starting mood from the deck title. */
function guessMood(title: string) {
  if (/AI|인공지능|기술|데이터|디지털|플랫폼|IT|소프트웨어|자동화|로봇|키오스크/i.test(title)) return "tech";
  if (/축제|행사|이벤트|홍보|마케팅|런칭|출시|캠페인/.test(title)) return "bright";
  if (/감성|추억|이야기|가족|여행|사랑/.test(title)) return "emotional";
  if (/자연|명상|휴식|건강|힐링|환경/.test(title)) return "calm";
  return "corporate";
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
type RenderState =
  | { state: "idle" }
  | { state: "preparing"; step: string }
  | { state: "rendering"; progress: number; frames?: string }
  | { state: "done"; size: number }
  | { state: "error"; error: string };

const RATES = [0.9, 1, 1.1, 1.2];

/* ------------------------------------------------------------------ slide text */

const SKIP = new Set(["image", "edits", "type", "variant", "src", "alt", "credit", "link", "prompt", "source", "kind", "unit"]);
/** Every readable string of a slide, without **markup** or [placeholders]. */
function slideStrings(v: unknown, key = ""): string[] {
  if (SKIP.has(key)) return [];
  if (typeof v === "string") {
    const t = v.replace(/\*\*/g, "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
    return t && !/^[\s·,.-]*$/.test(t) ? [t] : [];
  }
  if (Array.isArray(v)) return v.flatMap((x) => slideStrings(x));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => slideStrings(x, k));
  return [];
}

/** A first narration draft: the title, then the main lines. */
function draftNarration(s: Slide) {
  const lines = slideStrings(s);
  const text = lines.slice(0, 6).join(". ").replace(/\.\./g, ".");
  return text.length > 400 ? text.slice(0, 400) : text;
}

/* ------------------------------------------------------------------ dialog */

export default function VideoDialog({ title, slides, theme, onClose }: { title: string; slides: Slide[]; theme: Theme; onClose: () => void }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [narrate, setNarrate] = useState(true);
  const [voice, setVoice] = useState("");
  const [rate, setRate] = useState(1);
  const [scripts, setScripts] = useState(() => slides.map(draftNarration));
  const [options, setOptions] = useState<VideoOptions>(DEFAULT_OPTIONS);
  const [writing, setWriting] = useState(false);

  const [capturing, setCapturing] = useState(false);
  const [prep, setPrep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<(VideoJob & { key: string }) | null>(null);
  const [render, setRender] = useState<RenderState>({ state: "idle" });
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/video/config")
      .then((r) => r.json())
      .then((c: Config) => {
        if (!alive) return;
        setConfig(c);
        setVoice(c.voice);
        setNarrate(c.tts);
      })
      .catch(() => alive && setError("영상 설정을 불러오지 못했어요."));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !prep && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, prep]);

  const narrationKey = JSON.stringify({ narrate: narrate && config?.tts, voice, rate, scripts, slides });
  const stale = Boolean(job && job.key !== narrationKey);
  const music = useMemo(() => config?.music ?? [], [config]);
  const props = useMemo(() => (job ? buildProps(job, options, music) : null), [job, options, music]);
  const set = <K extends keyof VideoOptions>(k: K, v: VideoOptions[K]) => setOptions((o) => ({ ...o, [k]: v }));

  /* ---- 1. AI narration */
  const writeScripts = async () => {
    setWriting(true);
    setError(null);
    try {
      const res = await fetch("/api/video/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, slides: slides.map((s) => slideStrings(s).join("\n")) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "대본을 만들지 못했어요.");
      setScripts((cur) => cur.map((c, i) => data.scripts[i] || c));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWriting(false);
    }
  };

  /* ---- 2. capture layers + narration → preview */
  const prepare = async () => {
    setError(null);
    setRender({ state: "idle" });
    setPrep("장면을 나누는 중…");
    setCapturing(true);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const captured = await captureVideoSlides(stage.current!, (d, n) => setPrep(`장면을 나누는 중… ${d}/${n}`));
      setCapturing(false);
      const speak = narrate && Boolean(config?.tts);
      setPrep(speak ? "Google 음성으로 내레이션 만드는 중…" : "영상 재료 올리는 중…");
      const res = await fetch("/api/video/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides: captured.map((c, i) => ({ ...c, narration: scripts[i] })), voice, rate, narrate: speak }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "영상 재료를 준비하지 못했어요.");
      setJob({ ...(data as VideoJob), key: narrationKey });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCapturing(false);
      setPrep(null);
    }
  };

  /* ---- 3. MP4 */
  const startRender = async () => {
    if (!job) return;
    setError(null);
    setRender({ state: "preparing", step: "렌더링 시작 중" });
    const res = await fetch(`/api/video/jobs/${job.id}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ options }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setRender({ state: "error", error: data.error ?? "렌더링을 시작하지 못했어요." });
      return;
    }
    setRender(data);
  };
  const rendering = render.state === "preparing" || render.state === "rendering";
  useEffect(() => {
    if (!job || !rendering) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/video/jobs/${job.id}`).then((x) => x.json()).catch(() => null);
      if (r) setRender(r);
    }, 1000);
    return () => clearInterval(t);
  }, [job, rendering]);

  const seconds = props ? Math.round(videoFrames(props) / FPS) : 0;

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#0b1020]/45 p-6" onMouseDown={(e) => e.target === e.currentTarget && !prep && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="영상 제작" className="flex h-[min(860px,94vh)] w-[min(1240px,96vw)] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <header className="flex shrink-0 items-center gap-3 border-b border-[#eceef3] px-7 py-4">
          <VideoGlyph />
          <div className="min-w-0">
            <h2 className="truncate text-[21px] font-bold text-[#1b2240]">영상 제작</h2>
            <p className="truncate text-[13.5px] text-[#6b7183]">{title} · 슬라이드 {slides.length}장을 애니메이션 영상으로 만들어요</p>
          </div>
          <button onClick={onClose} disabled={Boolean(prep)} aria-label="닫기" className="ml-auto grid size-10 place-items-center rounded-full hover:bg-[#f1f3f7] disabled:opacity-40">
            <CloseIcon size={20} />
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* settings */}
          <div className="w-[440px] shrink-0 overflow-y-auto border-r border-[#eceef3] px-6 py-5">
            <Section
              title="내레이션"
              right={
                <Toggle on={narrate && Boolean(config?.tts)} disabled={!config?.tts} onChange={setNarrate} label="내레이션 사용" />
              }
            >
              {config && !config.tts && (
                <p className="mb-3 rounded-xl bg-[#fff8eb] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#8a5a00]">
                  Google 음성(TTS) 키가 없어 내레이션 없이 만들어요. .env.local의 GOOGLE_TTS_API_KEY에 키를 넣고 서버를 다시 시작하면 음성이 들어가요.
                </p>
              )}
              <div className="grid grid-cols-[1fr_96px] gap-2">
                <Select label="목소리" value={voice} onChange={setVoice} options={(config?.voices ?? []).map((v) => ({ value: v.id, label: v.label }))} disabled={!narrate || !config?.tts} />
                <Select label="속도" value={String(rate)} onChange={(v) => setRate(Number(v))} options={RATES.map((r) => ({ value: String(r), label: `${r}×` }))} disabled={!narrate || !config?.tts} />
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[13.5px] text-[#6b7183]">슬라이드별 대본</span>
                <button
                  onClick={writeScripts}
                  disabled={writing || !config?.script}
                  className="flex items-center gap-1.5 rounded-full border border-[#dfe3ea] px-3 py-1.5 text-[13.5px] font-semibold text-[#1b2240] hover:bg-[#f4f6fa] disabled:opacity-50"
                >
                  <SparklesIcon size={15} />
                  {writing ? "대본 쓰는 중…" : "AI로 대본 쓰기"}
                </button>
              </div>
              <ol className="mt-2 flex flex-col gap-2">
                {scripts.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-2 w-5 shrink-0 text-right text-[12.5px] font-semibold text-[#8a90a2]">{i + 1}</span>
                    <textarea
                      value={s}
                      onChange={(e) => setScripts((cur) => cur.map((c, k) => (k === i ? e.target.value : c)))}
                      rows={3}
                      maxLength={1500}
                      aria-label={`슬라이드 ${i + 1} 대본`}
                      className="min-w-0 flex-1 resize-y rounded-xl border border-[#e1e4eb] px-3 py-2 text-[14px] leading-relaxed outline-none focus:border-[#2f6fe0]"
                    />
                  </li>
                ))}
              </ol>
            </Section>

            <Section title="배경음악">
              <YoutubeMusic
                title={title}
                enabled={Boolean(config?.youtube)}
                onUploaded={(id, list) => {
                  setConfig((c) => c && { ...c, music: list });
                  set("bgm", id);
                }}
              />
              <p className="mb-2 mt-4 text-[13.5px] font-semibold text-[#1b2240]">사용할 음악</p>
              <MusicList tracks={music} value={options.bgm} onPick={(id) => set("bgm", id)} />
              <label className="mt-3 flex items-center gap-3 text-[13.5px] text-[#4b5163]">
                음량
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.02}
                  value={options.bgmVolume}
                  onChange={(e) => set("bgmVolume", Number(e.target.value))}
                  className="flex-1 accent-[#2f6fe0]"
                  aria-label="배경음악 음량"
                />
                <span className="w-9 text-right tabular-nums">{Math.round(options.bgmVolume * 100)}</span>
              </label>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#8a90a2]">
                YouTube에서 고른 곡의 음원 파일을 올리면 여기에 추가돼요. 올린 파일은 public/audio/bgm 폴더에 저장돼요.
              </p>
            </Section>

            <Section title="효과음" right={<Toggle on={options.sfx} onChange={(v) => set("sfx", v)} label="효과음 사용" />}>
              <p className="text-[13px] text-[#6b7183]">장면이 바뀔 때 휙, 글자가 나타날 때 톡 소리를 넣어요.</p>
            </Section>

            <Section title="애니메이션">
              <Segmented<Motion>
                value={options.motion}
                onChange={(v) => set("motion", v)}
                items={[
                  ["soft", "부드럽게"],
                  ["dynamic", "역동적으로"],
                ]}
              />
              <p className="mb-2 mt-4 text-[13.5px] font-semibold text-[#1b2240]">장면 전환</p>
              <Segmented<Transition>
                value={options.transition}
                onChange={(v) => set("transition", v)}
                items={[
                  ["fade", "페이드"],
                  ["slide", "슬라이드"],
                  ["zoom", "줌"],
                ]}
              />
            </Section>
          </div>

          {/* preview */}
          <div className="flex min-w-0 flex-1 flex-col bg-[#f6f7fa] px-7 py-5">
            <div className="overflow-hidden rounded-2xl bg-black shadow-[0_8px_30px_rgba(20,30,60,0.18)]">
              {props && !stale ? (
                <Player
                  component={DeckVideo}
                  inputProps={props}
                  durationInFrames={videoFrames(props)}
                  // open on the composed first slide rather than its empty first frame
                  initialFrame={Math.min(2 * FPS, videoFrames(props) - 1)}
                  fps={FPS}
                  compositionWidth={VIDEO_W}
                  compositionHeight={VIDEO_H}
                  controls
                  // two slides overlap during a transition (narration, whoosh, pops) plus the music:
                  // the default of 5 shared audio tags is too few
                  numberOfSharedAudioTags={24}
                  style={{ width: "100%", aspectRatio: "16 / 9" }}
                />
              ) : (
                <div className="relative">
                  <div className="opacity-60">
                    <SlideView slide={slides[0]} theme={theme} />
                  </div>
                  <div className="absolute inset-0 grid place-items-center">
                    <span className="rounded-full bg-black/60 px-5 py-2.5 text-[15px] font-medium text-white">
                      {prep ?? (stale ? "대본·목소리가 바뀌었어요. 미리보기를 다시 만들어 주세요." : "미리보기를 만들면 여기서 재생돼요")}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {job && !stale && (
              <p className="mt-3 text-[13.5px] text-[#6b7183]">
                길이 {Math.floor(seconds / 60)}분 {seconds % 60}초 · 1920×1080 · {FPS}fps
                {job.slides.some((s) => s.narration) ? " · 내레이션 포함" : ""}
              </p>
            )}
            <Credit source={music.find((t) => t.id === options.bgm)?.source} />
            {job?.warnings.map((w) => (
              <p key={w} className="mt-2 rounded-xl bg-[#fff8eb] px-4 py-2.5 text-[13.5px] text-[#8a5a00]">
                {w}
              </p>
            ))}
            {error && <p className="mt-3 rounded-xl bg-[#fff4f4] px-4 py-3 text-[14px] text-[#9b2c2c]">{error}</p>}

            <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
              <button
                onClick={prepare}
                disabled={Boolean(prep) || !config || rendering}
                className="h-12 rounded-full border border-[#cfd6e3] bg-white px-6 text-[16px] font-semibold text-[#1b2240] hover:bg-[#f4f6fa] disabled:opacity-50"
              >
                {prep ? "준비하는 중…" : job ? "미리보기 다시 만들기" : "미리보기 만들기"}
              </button>
              <button
                onClick={startRender}
                disabled={!job || stale || Boolean(prep) || rendering}
                className="h-12 rounded-full bg-[#2f6fe0] px-7 text-[16px] font-semibold text-white shadow-sm hover:bg-[#2560cc] disabled:opacity-45"
              >
                MP4로 내보내기
              </button>
              {render.state === "done" && job && (
                <a
                  href={`/api/video/jobs/${job.id}/files/video.mp4?download=${encodeURIComponent(safeName(title) + ".mp4")}`}
                  className="flex h-12 items-center rounded-full bg-[#0f9d58] px-6 text-[16px] font-semibold text-white hover:bg-[#0c8a4c]"
                >
                  다운로드{render.size ? ` (${(render.size / 1024 / 1024).toFixed(1)}MB)` : ""}
                </a>
              )}
            </div>
            {render.state !== "idle" && render.state !== "done" && (
              <div className="mt-3">
                {render.state === "error" ? (
                  <p className="rounded-xl bg-[#fff4f4] px-4 py-3 text-[14px] text-[#9b2c2c]">영상을 만들지 못했어요: {render.error}</p>
                ) : (
                  <>
                    <div className="h-2 overflow-hidden rounded-full bg-[#e3e7ef]">
                      <div className="h-full rounded-full bg-[#2f6fe0] transition-[width]" style={{ width: `${render.state === "rendering" ? Math.round(render.progress * 100) : 3}%` }} />
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#6b7183]">
                      {render.state === "rendering" ? `MP4 만드는 중… ${Math.round(render.progress * 100)}% (${render.frames ?? ""} 프레임)` : render.step}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* off-screen copies at a fixed size, split into layers */}
      {capturing && (
        <div ref={stage} aria-hidden="true" style={{ position: "fixed", left: -20000, top: 0, width: CAPTURE_WIDTH, pointerEvents: "none" }}>
          {slides.map((s, i) => (
            <div key={i} data-export-slide="" style={{ width: CAPTURE_WIDTH }}>
              <SlideView slide={s} theme={theme} eager />
            </div>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ parts */

function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-[#f0f2f6] py-4 first:pt-0 last:border-0">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[15.5px] font-bold text-[#1b2240]">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 rounded-full transition disabled:opacity-40 ${on ? "bg-[#2f6fe0]" : "bg-[#cfd5df]"}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function Select({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 w-full rounded-xl border border-[#dfe3ea] bg-white px-3 text-[14.5px] text-[#1b2240] outline-none focus:border-[#2f6fe0] disabled:opacity-50"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Segmented<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="flex rounded-xl bg-[#eef1f6] p-1">
      {items.map(([id, label]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`h-9 flex-1 rounded-lg text-[14px] font-semibold transition ${value === id ? "bg-white text-[#1b2240] shadow-sm" : "text-[#6b7183] hover:text-[#1b2240]"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Background music picked from YouTube: the attribution to put in the video description. */
function Credit({ source }: { source?: TrackSource }) {
  const [copied, setCopied] = useState(false);
  if (!source) return null;
  const line = creditLine(source);
  return (
    <div className="mt-3 rounded-xl border border-[#e4e7ee] bg-white px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-[13px] font-semibold text-[#1b2240]">배경음악 출처 표시</span>
        {source.license === "creativeCommon" && <span className="rounded bg-[#e8f6ee] px-1.5 text-[11.5px] font-semibold text-[#0f7a45]">CC BY · 표시 필수</span>}
        <button
          onClick={() => {
            void navigator.clipboard.writeText(line).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="ml-auto rounded-full border border-[#dfe3ea] px-3 py-1 text-[12.5px] font-semibold text-[#1b2240] hover:bg-[#f4f6fa]"
        >
          {copied ? "복사했어요" : "복사"}
        </button>
      </div>
      <p className="mt-1.5 break-all font-mono text-[12px] text-[#4b5163]">{line}</p>
      <p className="mt-1 text-[11.5px] text-[#8a90a2]">영상을 올릴 때 설명란에 넣어 주세요. 곡마다 원작자가 정한 이용 조건을 따라야 해요.</p>
    </div>
  );
}

/** Every usable track as a list: pick one, preview it. */
function MusicList({ tracks, value, onPick }: { tracks: AudioTrack[]; value: string; onPick: (id: string) => void }) {
  const rows = [{ id: "", label: "배경음악 없음", src: "" } as AudioTrack, ...tracks];
  return (
    <ul role="radiogroup" aria-label="배경음악" className="flex max-h-[220px] flex-col gap-1 overflow-y-auto rounded-xl border border-[#e4e7ee] p-1.5">
      {rows.map((t) => (
        <li key={t.id || "none"} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${value === t.id ? "bg-[#eef3ff]" : "hover:bg-[#f6f7fa]"}`}>
          <button role="radio" aria-checked={value === t.id} onClick={() => onPick(t.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
            <span className={`grid size-4 shrink-0 place-items-center rounded-full border-2 ${value === t.id ? "border-[#2f6fe0]" : "border-[#c3c9d5]"}`}>
              {value === t.id && <span className="size-2 rounded-full bg-[#2f6fe0]" />}
            </span>
            <span className="min-w-0 truncate text-[14px] text-[#1b2240]">{t.label}</span>
            {t.note && <span className="shrink-0 rounded-full bg-[#e8f6ee] px-2 py-0.5 text-[11.5px] font-semibold text-[#0f7a45]">{t.note}</span>}
          </button>
          {t.src && <PreviewAudio src={t.src} small />}
        </li>
      ))}
    </ul>
  );
}

/**
 * Copyright-free music suggestions from YouTube (searched automatically for the deck's mood).
 * YouTube gives no audio files, so a track is previewed with the embed player and added by
 * uploading the file the user downloads (YouTube Audio Library or the creator's page).
 */
function YoutubeMusic({ title, enabled, onUploaded }: { title: string; enabled: boolean; onUploaded: (id: string, music: AudioTrack[]) => void }) {
  const [mood, setMood] = useState(() => guessMood(title));
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [cc, setCc] = useState(false);
  const [state, setState] = useState<{ loading: boolean; items: YtTrack[]; error: string | null }>({ loading: enabled, items: [], error: null });
  const [playing, setPlaying] = useState<string | null>(null);
  const [upload, setUpload] = useState<{ busy: boolean; error: string | null; done: string | null }>({ busy: false, error: null, done: null });
  /** The YouTube track the user picked; the next uploaded file is attached to it. */
  const [chosen, setChosen] = useState<YtTrack | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const ac = new AbortController();
    const sp = new URLSearchParams({ mood, q: query, cc: cc ? "1" : "0" });
    fetch(`/api/video/youtube?${sp}`, { signal: ac.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "YouTube 검색에 실패했어요.");
        setState({ loading: false, items: data.items, error: null });
      })
      .catch((e: Error) => !ac.signal.aborted && setState({ loading: false, items: [], error: e.message }));
    return () => ac.abort();
  }, [enabled, mood, query, cc]);

  const reload = (fn: () => void) => {
    setState((s) => ({ ...s, loading: true }));
    setPlaying(null);
    fn();
  };

  const onFile = async (file: File) => {
    setUpload({ busy: true, error: null, done: null });
    const form = new FormData();
    form.append("file", file);
    if (chosen) {
      form.append("sourceTitle", chosen.title);
      form.append("sourceChannel", chosen.channel);
      form.append("sourceUrl", chosen.url);
      form.append("sourceLicense", chosen.license);
    }
    try {
      const res = await fetch("/api/video/music", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "파일을 올리지 못했어요.");
      onUploaded(data.id, data.music);
      setUpload({ busy: false, error: null, done: `"${chosen?.title ?? file.name}"을(를) 배경음악으로 설정했어요.` });
      setChosen(null);
    } catch (e) {
      setUpload({ busy: false, error: (e as Error).message, done: null });
    }
  };

  return (
    <div className="rounded-2xl border border-[#e4e7ee] bg-[#fbfcfe] p-3">
      <div className="flex items-center gap-2">
        <svg width="22" height="16" viewBox="0 0 28 20" aria-hidden="true">
          <rect width="28" height="20" rx="5" fill="#ff0033" />
          <path d="M11 6v8l7-4z" fill="#fff" />
        </svg>
        <span className="text-[14px] font-bold text-[#1b2240]">YouTube에서 저작권 없는 음악 찾기</span>
      </div>

      {!enabled ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-[#8a5a00]">
          YouTube API 키가 없어 자동으로 찾지 못했어요. .env.local의 YOUTUBE_API_KEY에 키를 넣으면 덱 분위기에 맞는 음악을 찾아 드려요. 아래 목록에서 골라 주세요.
        </p>
      ) : (
        <>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {MOODS.map(([id, label]) => (
              <button
                key={id}
                onClick={() => reload(() => (setMood(id), setQuery(""), setInput("")))}
                aria-pressed={mood === id && !query}
                className={`rounded-full px-3 py-1 text-[13px] font-medium ${mood === id && !query ? "bg-[#1b2240] text-white" : "bg-[#eef1f6] text-[#4b5163] hover:bg-[#e3e7ee]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reload(() => setQuery(input.trim()));
            }}
            className="mt-2 flex gap-1.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="직접 검색 (예: lofi, piano)"
              aria-label="YouTube 음악 검색"
              className="h-9 min-w-0 flex-1 rounded-lg border border-[#dfe3ea] bg-white px-3 text-[13.5px] outline-none focus:border-[#2f6fe0]"
            />
            <label className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-[#4b5163]">
              <input type="checkbox" checked={cc} onChange={(e) => reload(() => setCc(e.target.checked))} className="accent-[#2f6fe0]" />
              CC만
            </label>
          </form>

          <div className="mt-2 max-h-[300px] overflow-y-auto">
            {state.loading ? (
              <p className="py-6 text-center text-[13px] text-[#8a90a2]">YouTube에서 찾는 중…</p>
            ) : state.error ? (
              <p className="mt-1 rounded-lg bg-[#fff8eb] px-3 py-2 text-[12.5px] leading-relaxed text-[#8a5a00]">
                {state.error} 아래 목록에서 골라 주세요.
              </p>
            ) : state.items.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-[#8a90a2]">찾은 음악이 없어요. 다른 분위기나 검색어로 찾아보세요.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {state.items.map((t) => (
                  <li key={t.id} className={`rounded-xl bg-white p-1.5 ring-1 ${chosen?.id === t.id ? "ring-2 ring-[#2f6fe0]" : "ring-[#eceef3]"}`}>
                    <div className="flex items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.thumb} alt="" className="h-[42px] w-[74px] shrink-0 rounded-md object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[12.5px] font-semibold leading-snug text-[#1b2240]" title={t.title}>
                          {t.title}
                        </p>
                        <p className="truncate text-[11.5px] text-[#8a90a2]">
                          {t.channel}
                          {t.duration ? ` · ${mmss(t.duration)}` : ""}
                          {t.license === "creativeCommon" && <span className="ml-1.5 rounded bg-[#e8f6ee] px-1 font-semibold text-[#0f7a45]">CC BY</span>}
                        </p>
                      </div>
                      <button
                        onClick={() => setPlaying((p) => (p === t.id ? null : t.id))}
                        aria-label={playing === t.id ? "미리 듣기 닫기" : "미리 듣기"}
                        className={`grid size-8 shrink-0 place-items-center rounded-lg text-[12px] ${playing === t.id ? "bg-[#1b2240] text-white" : "border border-[#dfe3ea] text-[#1b2240] hover:bg-[#f4f6fa]"}`}
                      >
                        {playing === t.id ? "■" : "▶"}
                      </button>
                      <a href={t.url} target="_blank" rel="noopener noreferrer" aria-label="YouTube에서 열기" title="YouTube에서 열기" className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#dfe3ea] text-[13px] text-[#1b2240] hover:bg-[#f4f6fa]">
                        ↗
                      </a>
                    </div>
                    <button
                      onClick={() => {
                        setChosen(t);
                        setUpload({ busy: false, error: null, done: null });
                      }}
                      aria-pressed={chosen?.id === t.id}
                      className={`mt-1.5 h-8 w-full rounded-lg text-[12.5px] font-semibold ${chosen?.id === t.id ? "bg-[#2f6fe0] text-white" : "bg-[#eef3ff] text-[#1f4fb8] hover:bg-[#e2ebff]"}`}
                    >
                      {chosen?.id === t.id ? "✓ 선택한 곡 · 아래에서 음원 파일을 올려 주세요" : "이 곡 사용"}
                    </button>
                    {playing === t.id && (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${t.id}?autoplay=1&rel=0`}
                        title={t.title}
                        allow="autoplay; encrypted-media"
                        className="mt-1.5 aspect-video w-full rounded-lg"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <div className="mt-3 border-t border-[#eceef3] pt-3">
        {chosen && (
          <div className="mb-2.5 rounded-xl bg-[#eef3ff] p-2.5">
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-[#1b2240]">
                <b>선택한 곡</b> · {chosen.title}
                <span className="block text-[11.5px] text-[#4b5163]">{chosen.channel}</span>
              </p>
              <button onClick={() => setChosen(null)} aria-label="선택 취소" className="shrink-0 text-[#6b7183] hover:text-[#1b2240]">
                <CloseIcon size={14} />
              </button>
            </div>
            <ol className="mt-1.5 list-decimal pl-4 text-[11.5px] leading-relaxed text-[#4b5163]">
              <li>
                <a href={chosen.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f4fb8] underline">
                  YouTube에서 열기
                </a>{" "}
                → 영상 설명의 다운로드 링크나{" "}
                <a href="https://www.youtube.com/audiolibrary" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f4fb8] underline">
                  오디오 보관함
                </a>
                에서 이 곡을 받아요.
              </li>
              <li>받은 파일을 아래 버튼으로 올리면 이 곡이 배경음악으로 설정돼요.</li>
            </ol>
          </div>
        )}
        <input ref={fileRef} type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,audio/*" className="hidden" onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void onFile(f);
          }}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={upload.busy}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#1b2240] text-[14px] font-semibold text-white hover:bg-[#2b3250] disabled:opacity-60"
        >
          {upload.busy ? "올리는 중…" : chosen ? "선택한 곡의 음원 파일 올리기" : "음원 파일 올리기 → 배경음악으로 설정"}
        </button>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#8a90a2]">
          YouTube는 음원 파일을 주지 않아요. 마음에 드는 곡은 YouTube 스튜디오 › 오디오 보관함(또는 원작자가 제공하는 다운로드)에서 받아 올려 주세요. CC BY 곡은 영상 설명에 원작자를 표시해야 해요.
        </p>
        {upload.done && <p className="mt-1.5 text-[12.5px] font-medium text-[#0f7a45]">{upload.done}</p>}
        {upload.error && <p className="mt-1.5 text-[12.5px] text-[#9b2c2c]">{upload.error}</p>}
      </div>
    </div>
  );
}

function PreviewAudio({ src, small }: { src?: string; small?: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          const a = ref.current;
          if (!a || !src) return;
          if (a.paused) void a.play();
          else a.pause();
        }}
        disabled={!src}
        aria-label={playing ? "미리 듣기 정지" : "미리 듣기"}
        className={`grid shrink-0 place-items-center rounded-lg border border-[#dfe3ea] bg-white text-[#1b2240] hover:bg-[#f4f6fa] disabled:opacity-40 ${small ? "size-8 text-[11px]" : "size-11"}`}
      >
        {playing ? "■" : "▶"}
      </button>
      {src && <audio ref={ref} src={src} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />}
    </>
  );
}

function VideoGlyph() {
  return (
    <span className="grid size-10 place-items-center rounded-xl bg-[#eef3ff] text-[#2f6fe0]">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="6" width="14" height="12" rx="2" />
        <path d="m16 10 6-3v10l-6-3" />
      </svg>
    </span>
  );
}
