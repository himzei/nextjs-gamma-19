"use client";

import type { Editor as TiptapEditor } from "@tiptap/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clearEdit, patchEdit } from "@/lib/slide-edit";
import { LAYOUT_LABEL, type Layout } from "@/lib/deck-types";
import { TEMPLATES } from "@/lib/templates/data";
import { SOURCES } from "@/lib/images-types";
import type { Img, Slide, Theme } from "@/lib/templates/types";
import {
  ChevronDownIcon,
  CloseIcon,
  MoreIcon,
  PaletteIcon,
  PlayIcon,
  PlusIcon,
  SparklesIcon,
} from "../icons";
import SlideEditor, { type TextSelection } from "../slide-edit/SlideEditor";
import SlideView from "../slides/SlideView";
import { useElapsed } from "./PlanPanel";
import Squiggle from "./Squiggle";

export type DeckState = {
  status: "thinking" | "writing" | "done" | "error";
  title: string;
  template: { slug: string; title: string };
  theme: Theme;
  layouts: Layout[];
  /** Plan card titles, shown on placeholders until each slide is written. */
  titles: string[];
  /** null = not written yet */
  slides: (Slide | null)[];
  progress: { index: number; ratio: number } | null;
  startedAt: number;
  error?: string;
  /** Index of a slide the agent is rewriting. */
  revising?: number;
};

export type DeckDoc = { theme: Theme; slides: Slide[] };

const FormatBar = dynamic(() => import("../slide-edit/FormatBar"), { ssr: false });
const ShareDialog = dynamic(() => import("../export/ShareDialog"), { ssr: false });
const MediaPanel = dynamic(() => import("../slide-edit/MediaPanel"), { ssr: false });
const VideoDialog = dynamic(() => import("../video/VideoDialog"), { ssr: false });

const slideImage = (s: Slide | undefined): Img | undefined => (s && "image" in s ? s.image : undefined);
/** Title and a few lines of a slide, as context for AI image prompts. */
function slideContext(s: Slide) {
  const r = s as Record<string, unknown>;
  const title = typeof r.title === "string" ? r.title : typeof r.quote === "string" ? r.quote : "";
  const text = ["subtitle", "intro", "eyebrow"].map((k) => r[k]).filter((v): v is string => typeof v === "string").join(" · ");
  return { title, text };
}

const HEADING_FONT: Record<Theme["heading"], string> = {
  sans: "font-sans",
  serif: "font-serif",
  hand: "font-hand",
  display: "font-display",
};

export const deckPercent = (d: DeckState) => {
  const done = d.slides.filter(Boolean).length;
  const partial = d.progress && !d.slides[d.progress.index] ? d.progress.ratio : 0;
  return Math.round(((done + partial) / Math.max(d.layouts.length, 1)) * 100);
};

/* ================================================================ panel */

export default function DeckPanel({
  deck,
  selected,
  onSelect,
  onChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onAgent,
  onStop,
}: {
  deck: DeckState;
  selected: number;
  onSelect: (i: number) => void;
  /** Commit an edit (goes into undo history). */
  onChange: (doc: DeckDoc) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Focus the chat to ask the agent about slide `i`. */
  onAgent: (i: number) => void;
  onStop: () => void;
}) {
  const busy = deck.status === "thinking" || deck.status === "writing";
  if (busy || deck.status === "error") return <Generating deck={deck} onStop={onStop} />;
  return (
    <Editor
      deck={deck}
      selected={selected}
      onSelect={onSelect}
      onChange={onChange}
      onUndo={onUndo}
      onRedo={onRedo}
      canUndo={canUndo}
      canRedo={canRedo}
      onAgent={onAgent}
    />
  );
}

/* ================================================================ generating */

function Generating({ deck, onStop }: { deck: DeckState; onStop: () => void }) {
  const { theme } = deck;
  const pct = deckPercent(deck);
  const elapsed = useElapsed(deck.startedAt, deck.status !== "error");
  const current = deck.slides.findIndex((s) => !s);
  const liveRef = useRef<HTMLLIElement>(null);

  // follow the slide being written
  useEffect(() => {
    liveRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [current]);

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#8fb6f2] shadow-[0_0_0_4px_rgba(120,165,240,0.12)]"
      style={{ background: theme.bg }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-4 z-20 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border-2 border-[#b8d0f6] bg-white py-2.5 pl-4 pr-3 shadow-[0_6px_20px_rgba(40,80,160,0.25)]">
          {deck.status === "error" ? (
            <span className="px-2 text-[16px] text-[#9b2c2c]">{deck.error}</span>
          ) : (
            <>
              <ProgressRing value={deck.status === "thinking" ? null : pct} />
              <span className="bg-linear-to-r from-[#5b9cf5] to-[#1d4fd8] bg-clip-text text-[18px] font-semibold text-transparent">
                {deck.status === "thinking" ? "슬라이드 구상 중…" : "슬라이드 작성 중…"}
              </span>
              <span className="min-w-[48px] text-right text-[18px] font-semibold tabular-nums text-[#2b3250]">
                {deck.status === "thinking" ? `${elapsed}초` : `${pct}%`}
              </span>
              <button onClick={onStop} className="ml-1 rounded-full border border-[#e1e4eb] px-3 py-1 text-[13.5px] font-medium hover:bg-[#f4f6fa]">
                중지
              </button>
            </>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <ol className="grid grid-cols-2 gap-x-10 gap-y-8 px-10 pb-12 pt-24">
          {deck.layouts.map((layout, i) => {
            const slide = deck.slides[i];
            const live = i === current && deck.status !== "error";
            return (
              <li key={i} ref={live ? liveRef : undefined} className="relative">
                {slide ? (
                  <div className="card-in overflow-hidden rounded-lg shadow-[0_6px_24px_rgba(0,0,0,0.25)]">
                    <SlideView slide={slide} theme={theme} eager={i < 4} />
                  </div>
                ) : (
                  <Placeholder theme={theme} layout={layout} index={i} live={live} title={deck.titles[i] ?? ""} />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Placeholder({ theme, layout, index, live, title }: { theme: Theme; layout: Layout; index: number; live: boolean; title: string }) {
  return (
    <div
      className={`relative grid aspect-video place-items-center rounded-lg border transition ${
        live ? "border-2 border-[#5b9cf5] shadow-[0_0_28px_rgba(91,156,245,0.55)]" : ""
      }`}
      style={{ borderColor: live ? undefined : theme.line, background: `color-mix(in srgb, ${theme.surface} 55%, ${theme.bg})` }}
    >
      {live && (
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[14px] font-semibold text-[#1b2240] shadow">
          <Squiggle width={22} />
          글쓰기
        </span>
      )}
      <div className="w-3/4 text-center">
        <p className={`text-[13px] font-semibold uppercase tracking-[0.12em] ${HEADING_FONT[theme.heading]}`} style={{ color: theme.muted }}>
          {String(index + 1).padStart(2, "0")} · {LAYOUT_LABEL[layout]}
        </p>
        <p
          className={`mt-3 text-[clamp(15px,1.5vw,24px)] font-bold leading-snug ${HEADING_FONT[theme.heading]}`}
          style={{ color: theme.accent }}
        >
          {title}
        </p>
        {live && (
          <div className="mx-auto mt-4 space-y-2.5">
            <div className="skeleton mx-auto h-3 w-3/4 rounded opacity-50" />
            <div className="skeleton mx-auto h-3 w-2/3 rounded opacity-35" />
          </div>
        )}
      </div>
    </div>
  );
}

function ProgressRing({ value }: { value: number | null }) {
  const r = 11;
  const c = 2 * Math.PI * r;
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" className={value === null ? "animate-spin" : ""}>
      <circle cx="15" cy="15" r={r} fill="none" stroke="#e3ebfa" strokeWidth="4" />
      <circle
        cx="15"
        cy="15"
        r={r}
        fill="none"
        stroke="#2f6fe0"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={value === null ? c * 0.7 : c * (1 - value / 100)}
        transform="rotate(-90 15 15)"
        style={{ transition: "stroke-dashoffset .4s" }}
      />
    </svg>
  );
}

/* ================================================================ editor */

/** Blank slide of a layout, for "블록 추가". Text in [ ] is for the user or the agent to fill. */
function blankSlide(layout: Exclude<Layout, "cover">): Slide {
  switch (layout) {
    case "bullets":
      return { type: "bullets", title: "새 슬라이드", items: [{ title: "[요점 1]" }, { title: "[요점 2]" }, { title: "[요점 3]" }] };
    case "cards":
      return { type: "cards", title: "새 슬라이드", cards: [1, 2, 3].map((n) => ({ title: `[항목 ${n}]`, body: "[설명]" })) };
    case "stats":
      return { type: "stats", title: "새 슬라이드", stats: [1, 2, 3].map((n) => ({ value: "[수치]", label: `[지표 ${n}]` })) };
    case "table":
      return { type: "table", title: "새 슬라이드", columns: ["[항목]", "[값]", "[비고]"], rows: [["[기재]", "[기재]", "[기재]"]] };
    case "timeline":
      return { type: "timeline", title: "새 슬라이드", steps: [1, 2, 3].map((n) => ({ label: `${n}단계`, title: "[단계]", body: "[설명]" })) };
    case "quote":
      return { type: "quote", quote: "[핵심 메시지]", author: "오늘의 핵심 메시지" };
    case "closing":
      return { type: "closing", title: "새 슬라이드", items: ["[요청 사항]"] };
  }
}
const ADDABLE: Exclude<Layout, "cover">[] = ["bullets", "cards", "stats", "table", "timeline", "quote", "closing"];

function Editor({
  deck,
  selected,
  onSelect,
  onChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onAgent,
}: {
  deck: DeckState;
  selected: number;
  onSelect: (i: number) => void;
  onChange: (doc: DeckDoc) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onAgent: (i: number) => void;
}) {
  const slides = deck.slides.filter((s): s is Slide => Boolean(s));
  const { theme } = deck;
  const commit = (next: Slide[]) => onChange({ theme, slides: next });
  const insertAt = (at: number, s: Slide) => {
    commit([...slides.slice(0, at), s, ...slides.slice(at)]);
    onSelect(at);
  };
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    refs.current[selected]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected, deck.revising]);

  // text block selection on the active slide (Konva layer + Tiptap editor)
  const [textSel, setTextSel] = useState<TextSelection>(null);
  const [tiptap, setTiptap] = useState<TiptapEditor | null>(null);
  const [selFor, setSelFor] = useState(selected);
  const [media, setMedia] = useState(false);
  if (selFor !== selected) {
    setSelFor(selected);
    setTextSel(null);
    setMedia(false);
  }
  const latest = useRef({ slides, theme, onChange });
  useEffect(() => {
    latest.current = { slides, theme, onChange };
  });
  const commitSlide = useCallback((i: number, next: Slide) => {
    const { slides: cur, theme: th, onChange: change } = latest.current;
    if (!cur[i]) return;
    change({ theme: th, slides: cur.map((s, k) => (k === i ? next : s)) });
  }, []);
  const commitActive = useCallback((next: Slide) => commitSlide(selected, next), [commitSlide, selected]);
  const activeSlide = slides[selected];

  // keyboard: ctrl/cmd+Z / shift+Z for undo/redo (outside text fields)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onUndo, onRedo]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e4e7ee] bg-white shadow-[0_2px_10px_rgba(20,30,60,0.06)]">
      {media && activeSlide && slideImage(activeSlide) && (
        <MediaPanel
          key={selected}
          image={slideImage(activeSlide)!}
          context={slideContext(activeSlide)}
          deckImages={slides.map(slideImage).filter((x): x is Img => Boolean(x))}
          onApply={(img) => commitActive({ ...activeSlide, image: img } as Slide)}
          onClose={() => setMedia(false)}
        />
      )}

      {/* toolbar */}
      <div className="flex h-[64px] shrink-0 items-center gap-2 border-b border-[#eceef3] px-4">
        <button
          onClick={() => onAgent(selected)}
          className="flex h-11 items-center gap-2 rounded-xl bg-[#f1f3f7] px-4 text-[17px] font-semibold hover:bg-[#e8ebf1]"
        >
          <SparklesIcon size={20} />
          Agent
        </button>
        <ToolButton label="실행 취소 (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
          <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </ToolButton>
        <ToolButton label="다시 실행 (Ctrl+Shift+Z)" disabled={!canRedo} onClick={onRedo}>
          <path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </ToolButton>
        <span className="mx-2 h-6 w-px bg-[#e4e7ee]" />
        <AddBlockMenu onAdd={(l) => insertAt(selected + 1, blankSlide(l))} />
        <ToolButton
          label={slideImage(activeSlide) ? "이미지 바꾸기" : "이 슬라이드에는 이미지가 없어요"}
          disabled={!slideImage(activeSlide) || deck.revising !== undefined}
          onClick={() => {
            setTextSel(null);
            setMedia(true);
          }}
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="2" />
          <path d="m21 16-5-5-9 9" />
        </ToolButton>
        <span className="ml-auto text-[14px] text-[#8a90a2]">
          {deck.template.title} 템플릿 · 슬라이드 {slides.length}장
        </span>
      </div>

      {/* text formatting for the selected block */}
      <div className="flex h-[52px] shrink-0 items-center overflow-x-auto border-b border-[#eceef3] bg-[#fafbfd] px-4">
        {textSel && activeSlide ? (
          <FormatBar
            key={`${selected}-${textSel.path}`}
            path={textSel.path}
            edit={activeSlide.edits?.[textSel.path]}
            theme={theme}
            editor={textSel.editing ? tiptap : null}
            onPatch={(p) => commitActive(patchEdit(activeSlide, textSel.path, p))}
            onReset={() => commitActive(clearEdit(activeSlide, textSel.path))}
            onDelete={() => {
              commitActive(patchEdit(activeSlide, textSel.path, { hidden: true }));
              setTextSel(null);
            }}
          />
        ) : (
          <p className="text-[13.5px] text-[#8a90a2]">
            슬라이드의 글자를 클릭해 선택하세요 · 끌어서 이동, 양옆 손잡이로 너비 조절 · 한 번 더 클릭(또는 Enter)하면 내용을 고칠 수 있어요 · 이미지는 더블클릭해 바꿔요
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" style={{ background: `color-mix(in srgb, ${theme.bg} 92%, #000)` }}>
        <div className="mx-auto max-w-[1180px] px-20 py-10">
          {slides.map((s, i) => {
            const active = i === selected;
            const revising = deck.revising === i;
            // the active slide gets the editor; a slide being rewritten stays read-only
            return (
              <div key={i} ref={(el) => void (refs.current[i] = el)} className="group/slide relative mb-4">
                {/* side tools */}
                <div
                  className={`absolute -left-14 top-0 flex flex-col gap-2 transition ${
                    active ? "opacity-100" : "opacity-0 group-hover/slide:opacity-100"
                  }`}
                >
                  <SlideMenu
                    index={i}
                    count={slides.length}
                    onMove={(d) => {
                      const next = [...slides];
                      [next[i], next[i + d]] = [next[i + d], next[i]];
                      commit(next);
                      onSelect(i + d);
                    }}
                    onDuplicate={() => insertAt(i + 1, structuredClone(s))}
                    onResetEdits={s.edits ? () => commitSlide(i, { ...s, edits: undefined }) : undefined}
                    onDelete={() => {
                      commit(slides.filter((_, k) => k !== i));
                      onSelect(Math.max(0, Math.min(i, slides.length - 2)));
                    }}
                  />
                  <button
                    onClick={() => onAgent(i)}
                    aria-label={`슬라이드 ${i + 1} AI로 고치기`}
                    title="AI로 고치기"
                    className="grid size-10 place-items-center rounded-xl border border-[#e1e4eb] bg-white text-[#1b2240] shadow-sm hover:bg-[#f4f6fa]"
                  >
                    <SparklesIcon size={18} />
                  </button>
                </div>

                {active && !revising ? (
                  <div className="relative overflow-hidden rounded-md ring-[3px] ring-[#5b9cf5]">
                    <SlideEditor
                      slide={s}
                      theme={theme}
                      eager={i < 2}
                      sel={textSel}
                      onSel={setTextSel}
                      onCommit={commitActive}
                      onEditor={setTiptap}
                      onImage={() => {
                        setTextSel(null);
                        setMedia(true);
                      }}
                    />
                  </div>
                ) : (
                <button
                  onClick={() => onSelect(i)}
                  aria-label={`슬라이드 ${i + 1} 선택`}
                  aria-pressed={active}
                  className={`relative block w-full overflow-hidden rounded-md text-left transition ${
                    active ? "ring-[3px] ring-[#5b9cf5]" : "ring-1 ring-black/10 hover:ring-[#5b9cf5]/60"
                  }`}
                >
                  <SlideView slide={s} theme={theme} eager={i < 2} />
                  {revising && (
                    <span className="absolute inset-0 grid place-items-center bg-black/35 backdrop-blur-[1px]">
                      <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[15px] font-semibold text-[#1b2240] shadow">
                        <Squiggle width={30} />
                        다시 쓰는 중
                      </span>
                    </span>
                  )}
                </button>
                )}

                <div className="mt-2 flex items-center justify-between text-[12.5px]" style={{ color: `color-mix(in srgb, ${theme.fg} 55%, transparent)` }}>
                  <span>
                    {i + 1} / {slides.length} · {LAYOUT_LABEL[s.type === "chart" ? "stats" : s.type]}
                  </span>
                  {"image" in s && s.image &&
                    (s.image.source === "ai" ? (
                      <span>AI 생성 이미지</span>
                    ) : (
                      <a href={s.image.link ?? SOURCES[s.image.source ?? "pexels"].site} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        사진: {s.image.credit} · {SOURCES[s.image.source ?? "pexels"].label}
                      </a>
                    ))}
                </div>

                {/* add below */}
                <div className="flex justify-center py-2 opacity-0 transition group-hover/slide:opacity-100 focus-within:opacity-100">
                  <div className="flex overflow-hidden rounded-xl bg-white shadow">
                    <button
                      onClick={() => insertAt(i + 1, blankSlide("bullets"))}
                      aria-label="아래에 빈 슬라이드 추가"
                      title="빈 슬라이드 추가"
                      className="grid h-10 w-12 place-items-center hover:bg-[#f4f6fa]"
                    >
                      <PlusIcon size={20} />
                    </button>
                    <button
                      onClick={() => {
                        insertAt(i + 1, blankSlide("bullets"));
                        onAgent(i + 1);
                      }}
                      aria-label="AI로 슬라이드 추가"
                      title="AI로 내용 채우기"
                      className="grid h-10 w-12 place-items-center border-l border-[#eceef3] hover:bg-[#f4f6fa]"
                    >
                      <SparklesIcon size={18} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <PrintDeck slides={slides} theme={theme} />
    </div>
  );
}

function ToolButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-xl text-[#1b2240] hover:bg-[#f2f4f8] disabled:opacity-35 disabled:hover:bg-transparent"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function AddBlockMenu({ onAdd }: { onAdd: (l: Exclude<Layout, "cover">) => void }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-11 items-center gap-2 rounded-xl px-3 text-[17px] font-semibold hover:bg-[#f2f4f8]"
      >
        <PlusIcon size={20} />
        블록 추가
        <ChevronDownIcon size={16} className="text-[#6b7183]" />
      </button>
      {open && (
        <ul role="menu" className="absolute left-0 top-12 z-30 w-52 rounded-xl border border-[#e4e7ee] bg-white p-1.5 shadow-[0_12px_32px_rgba(20,30,60,0.16)]">
          <li className="px-3 pb-1 pt-1.5 text-[12.5px] text-[#8a90a2]">선택한 슬라이드 아래에 추가</li>
          {ADDABLE.map((l) => (
            <li key={l}>
              <button
                role="menuitem"
                onClick={() => {
                  onAdd(l);
                  setOpen(false);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-[15px] hover:bg-[#f4f6fa]"
              >
                {LAYOUT_LABEL[l]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SlideMenu({
  index,
  count,
  onMove,
  onDuplicate,
  onDelete,
  onResetEdits,
}: {
  index: number;
  count: number;
  onMove: (d: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Present when the slide has text edits to undo. */
  onResetEdits?: () => void;
}) {
  const { open, setOpen, ref } = usePopover();
  const items: { label: string; run: () => void; disabled?: boolean; danger?: boolean }[] = [
    { label: "위로 이동", run: () => onMove(-1), disabled: index === 0 },
    { label: "아래로 이동", run: () => onMove(1), disabled: index === count - 1 },
    { label: "복제", run: onDuplicate },
    { label: "글자 편집 초기화", run: () => onResetEdits?.(), disabled: !onResetEdits },
    { label: "삭제", run: onDelete, disabled: count <= 1, danger: true },
  ];
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`슬라이드 ${index + 1} 메뉴`}
        className="grid size-10 place-items-center rounded-xl border border-[#e1e4eb] bg-white text-[#1b2240] shadow-sm hover:bg-[#f4f6fa]"
      >
        <MoreIcon size={18} className="rotate-90" />
      </button>
      {open && (
        <ul role="menu" className="absolute left-12 top-0 z-30 w-44 rounded-xl border border-[#e4e7ee] bg-white p-1 shadow-[0_12px_32px_rgba(20,30,60,0.16)]">
          {items.map((it) => (
            <li key={it.label}>
              <button
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  it.run();
                  setOpen(false);
                }}
                className={`w-full rounded-lg px-3 py-2 text-left text-[14.5px] hover:bg-[#f4f6fa] disabled:opacity-40 ${it.danger ? "text-[#c0392b]" : ""}`}
              >
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Off-screen copy of the deck, one slide per printed page (see globals.css @media print). */
// The editor only renders in the browser (after generation), so `document` is available here.
function PrintDeck({ slides, theme }: { slides: Slide[]; theme: Theme }) {
  return createPortal(
    <div className="print-deck" aria-hidden="true">
      {slides.map((s, i) => (
        <div key={i} className="print-slide">
          <SlideView slide={s} theme={theme} eager />
        </div>
      ))}
    </div>,
    document.body,
  );
}

/* ================================================================ header actions */

/** 스타일 · 공유 · 발표, shown in the top bar once the deck exists. */
export function DeckActions({
  deck,
  current,
  onTheme,
  onPresent,
}: {
  deck: DeckState;
  /** Slide selected in the editor (for "현재 슬라이드" exports). */
  current: number;
  onTheme: (t: Theme) => void;
  onPresent: () => void;
}) {
  const ready = deck.status === "done";
  const [sharing, setSharing] = useState(false);
  const [filming, setFilming] = useState(false);
  const slides = deck.slides.filter((s): s is Slide => Boolean(s));
  return (
    <div className="flex items-center gap-1.5">
      <StylePicker current={deck.theme} disabled={!ready} onPick={onTheme} />
      <button
        onClick={() => setSharing(true)}
        disabled={!ready}
        className="flex h-[46px] items-center gap-2 rounded-full px-4 text-[17px] font-medium hover:bg-[#eef1f6] disabled:opacity-50"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        공유
      </button>
      {sharing && (
        <ShareDialog
          title={deck.title}
          slides={slides}
          theme={deck.theme}
          current={Math.min(current, Math.max(slides.length - 1, 0))}
          onClose={() => setSharing(false)}
        />
      )}
      <button
        onClick={() => setFilming(true)}
        disabled={!ready}
        className="ml-1 flex h-[46px] items-center gap-2 rounded-full border border-[#d6dcea] bg-white px-5 text-[17px] font-semibold text-[#1b2240] transition hover:bg-[#f4f6fa] disabled:opacity-50"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="6" width="14" height="12" rx="2" />
          <path d="m16 10 6-3v10l-6-3" />
        </svg>
        영상 제작
      </button>
      {filming && <VideoDialog title={deck.title} slides={slides} theme={deck.theme} onClose={() => setFilming(false)} />}
      <button
        onClick={onPresent}
        disabled={!ready}
        className="ml-1 flex h-[46px] items-center gap-2.5 rounded-full bg-[#2f6fe0] px-6 text-[17px] font-semibold text-white shadow-sm transition hover:bg-[#2560cc] disabled:opacity-50"
      >
        <PlayIcon size={16} />
        발표
      </button>
    </div>
  );
}

function StylePicker({ current, disabled, onPick }: { current: Theme; disabled: boolean; onPick: (t: Theme) => void }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className="flex h-[46px] items-center gap-2 rounded-full px-4 text-[17px] font-medium hover:bg-[#eef1f6] disabled:opacity-50"
      >
        <PaletteIcon size={20} />
        스타일
      </button>
      {open && (
        <div className="absolute right-0 top-[52px] z-50 w-[320px] rounded-2xl border border-[#e4e7ee] bg-white p-3 shadow-[0_16px_40px_rgba(20,30,60,0.18)]">
          <p className="px-1 pb-2 text-[13.5px] text-[#6b7183]">템플릿 테마 · 글꼴과 색상만 바뀝니다</p>
          <ul className="grid grid-cols-2 gap-2">
            {TEMPLATES.map((t) => {
              const active = t.theme === current || JSON.stringify(t.theme) === JSON.stringify(current);
              return (
                <li key={t.slug}>
                  <button
                    onClick={() => {
                      onPick(t.theme);
                      setOpen(false);
                    }}
                    className={`w-full overflow-hidden rounded-xl border text-left transition ${
                      active ? "border-[#2f6fe0] ring-2 ring-[#2f6fe0]/30" : "border-[#e4e7ee] hover:border-[#b8c4dc]"
                    }`}
                  >
                    <div className="flex h-14 items-end gap-1.5 p-2.5" style={{ background: t.theme.bg }}>
                      <span className={`text-[20px] leading-none ${HEADING_FONT[t.theme.heading]}`} style={{ color: t.theme.fg }}>
                        가
                      </span>
                      <span className="mb-0.5 h-2.5 w-8 rounded-full" style={{ background: t.theme.accent }} />
                    </div>
                    <p className="truncate px-2.5 py-1.5 text-[12.5px] text-[#4b5163]">{t.title}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ================================================================ present */

export function Presenter({ slides, theme, start, onClose }: { slides: Slide[]; theme: Theme; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const last = slides.length - 1;

  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => {});
    const onFs = () => !document.fullscreenElement && onClose();
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, last));
      } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Home") setIndex(0);
      else if (e.key === "End") setIndex(last);
      else if (e.key === "Escape") onClose();
    };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [last, onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black">
      <div className="relative" style={{ width: "min(100vw, calc(100dvh * 16 / 9))" }}>
        <SlideView slide={slides[index]} theme={theme} eager />
        <button aria-label="이전 슬라이드" onClick={() => setIndex((i) => Math.max(i - 1, 0))} className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" />
        <button aria-label="다음 슬라이드" onClick={() => setIndex((i) => Math.min(i + 1, last))} className="absolute inset-y-0 right-0 w-2/3 cursor-e-resize" />
      </div>
      <div className="absolute bottom-4 right-4 flex items-center gap-3 rounded-full bg-white/10 px-4 py-2 text-[14px] text-white/80 backdrop-blur">
        {index + 1} / {slides.length}
        <button onClick={onClose} aria-label="발표 종료" className="rounded-full p-1 hover:bg-white/20">
          <CloseIcon size={16} />
        </button>
      </div>
    </div>
  );
}
