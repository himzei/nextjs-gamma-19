"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  aiImageUrl,
  ART_STYLES,
  HAS_HANGUL,
  nearestRatio,
  RATIOS,
  STYLE_GROUPS,
  type RatioId,
  type StyleGroup,
} from "@/lib/ai-image-types";
import { SOURCES, type Photo, type PhotoPage, type Source } from "@/lib/images-types";
import type { Img } from "@/lib/templates/types";
import { ChevronDownIcon, CloseIcon, SearchIcon, SparkleIcon } from "../icons";

/*
 * "미디어" side panel: replace the picture of the active slide with an AI-generated one
 * (Pollinations through /api/ai-image, prompt polished by EXAONE) or a Pexels / Pixabay photo.
 */

type Mode = "ai" | Source;
type Tile = { id: string; src: string; prompt: string; status: "queued" | "loading" | "done" | "error" };
type Saved = { src: string; prompt: string; at: number };

const HISTORY_KEY = "gammai:ai-images";
const COUNTS = [1, 2, 3, 4];

function readHistory(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Plain text of a slide field: drops the **highlight** markup. */
const plain = (s: unknown) => (typeof s === "string" ? s.replace(/\*\*/g, "").trim() : "");

export default function MediaPanel({
  image,
  context,
  deckImages,
  onApply,
  onClose,
}: {
  /** The slide's current picture. */
  image: Img;
  /** Slide texts, for prompt writing and the default search. */
  context: { title?: string; text?: string };
  /** Every picture used in the deck ("이 프레젠테이션"). */
  deckImages: Img[];
  onApply: (img: Img) => void;
  onClose: () => void;
}) {
  const [original] = useState(image);
  const [mode, setMode] = useState<Mode>("ai");
  const [config, setConfig] = useState<{ sources: Source[]; aiKey: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/media")
      .then((r) => r.json())
      .then((c) => alive && setConfig(c))
      .catch(() => alive && setConfig({ sources: [], aiKey: false }));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // the picture box on the slide decides the default aspect ratio
  const [slot] = useState(() => {
    const el = document.querySelector<HTMLElement>("[data-active-slide] [data-image]");
    const r = el?.getBoundingClientRect();
    return r && r.width && r.height ? { w: r.width, h: r.height } : { w: 16, h: 9 };
  });

  return (
    <aside
      aria-label="미디어"
      className="absolute inset-y-0 right-0 z-30 flex w-[min(480px,100%)] flex-col border-l border-[#e4e7ee] bg-white shadow-[-12px_0_30px_rgba(20,30,60,0.10)]"
    >
      <header className="flex shrink-0 items-center px-6 pb-3 pt-5">
        <h2 className="text-[28px] font-bold tracking-[-0.01em] text-[#1b2240]">미디어</h2>
        <button onClick={onClose} aria-label="미디어 닫기" className="ml-auto grid size-10 place-items-center rounded-full text-[#1b2240] hover:bg-[#f1f3f7]">
          <CloseIcon size={22} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
        <SourcePicker mode={mode} config={config} onPick={setMode} />

        {/* current picture */}
        <figure className="mt-5">
          <div
            className="relative mx-auto overflow-hidden rounded-xl bg-[#f1f3f7]"
            style={{ aspectRatio: `${slot.w} / ${slot.h}`, maxHeight: 300, maxWidth: "100%" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt={image.alt} className="size-full object-cover" />
          </div>
          <figcaption className="mt-2 flex items-center gap-2 text-[13px] text-[#6b7183]">
            <span className="min-w-0 flex-1 truncate">현재 이미지 · {creditText(image)}</span>
            {image.src !== original.src && (
              <button onClick={() => onApply(original)} className="shrink-0 rounded-full border border-[#e1e4eb] px-3 py-1 font-medium text-[#1b2240] hover:bg-[#f4f6fa]">
                원래 이미지로
              </button>
            )}
          </figcaption>
        </figure>

        {mode === "ai" ? (
          <AiImages
            current={image}
            context={context}
            deckImages={deckImages}
            defaultRatio={nearestRatio(slot.w, slot.h)}
            aiKey={config?.aiKey ?? false}
            onApply={onApply}
          />
        ) : (
          <StockImages key={mode} source={mode} current={image} defaultQuery={plain(context.title)} configured={config?.sources.includes(mode) ?? true} onApply={onApply} />
        )}
      </div>
    </aside>
  );
}

export function creditText(img: Img) {
  if (img.source === "ai") return "AI 생성 이미지";
  return `사진: ${img.credit} · ${SOURCES[img.source ?? "pexels"].label}`;
}

/* ------------------------------------------------------------------ source dropdown */

function SourcePicker({ mode, config, onPick }: { mode: Mode; config: { sources: Source[] } | null; onPick: (m: Mode) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  const options: { id: Mode; label: string; icon: ReactNode; note?: string }[] = [
    { id: "ai", label: "AI 이미지", icon: <SparkleIcon size={20} className="text-[#2f6fe0]" /> },
    ...(["pexels", "pixabay"] as Source[]).map((s) => ({
      id: s as Mode,
      label: `${SOURCES[s].label} 사진`,
      icon: <span className="grid size-5 place-items-center rounded-[5px] text-[11px] font-bold text-white" style={{ background: SOURCES[s].color }}>{SOURCES[s].label[0]}</span>,
      note: config && !config.sources.includes(s) ? "API 키 없음" : undefined,
    })),
  ];
  const cur = options.find((o) => o.id === mode)!;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-[60px] w-full items-center gap-3 rounded-full border border-[#dfe3ea] bg-white px-6 text-[18px] font-semibold text-[#1b2240] hover:border-[#c9cfdb]"
      >
        {cur.icon}
        {cur.label}
        <ChevronDownIcon size={20} className={`ml-auto transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" className="absolute inset-x-0 top-[66px] z-10 overflow-hidden rounded-2xl border border-[#e4e7ee] bg-white py-1.5 shadow-[0_12px_30px_rgba(20,30,60,0.14)]">
          {options.map((o) => (
            <li key={o.id}>
              <button
                role="option"
                aria-selected={o.id === mode}
                disabled={Boolean(o.note)}
                onClick={() => {
                  onPick(o.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 px-6 py-3 text-left text-[16.5px] text-[#1b2240] hover:bg-[#f4f6fa] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
              >
                {o.icon}
                {o.label}
                {o.note && <span className="ml-auto text-[13px] text-[#8a90a2]">{o.note}</span>}
                {o.id === mode && <span className="ml-auto text-[#2f6fe0]">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ AI images */

function AiImages({
  current,
  context,
  deckImages,
  defaultRatio,
  aiKey,
  onApply,
}: {
  current: Img;
  context: { title?: string; text?: string };
  deckImages: Img[];
  defaultRatio: RatioId;
  aiKey: boolean;
  onApply: (img: Img) => void;
}) {
  const [prompt, setPrompt] = useState(current.source === "ai" ? (current.prompt ?? "") : "");
  const [group, setGroup] = useState<StyleGroup>("추천");
  const [style, setStyle] = useState("auto");
  const [ratio, setRatio] = useState<RatioId>(defaultRatio);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [history, setHistory] = useState<Saved[]>(readHistory);
  const [tab, setTab] = useState<"deck" | "ai">("deck");

  const ctx = [plain(context.title), plain(context.text)].filter(Boolean).join(" — ");
  const styleDef = ART_STYLES.find((s) => s.id === style)!;
  const shownStyles = ART_STYLES.filter((s) => (group === "추천" ? s.recommended : s.group === group));

  const improve = async (text: string) => {
    const res = await fetch("/api/ai-image/prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: text, context: ctx, style: styleDef.suffix }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.prompt) throw new Error(data.error ?? "프롬프트를 개선하지 못했어요.");
    return data.prompt as string;
  };

  const onImprove = async () => {
    setError(null);
    setBusy("프롬프트 개선 중…");
    try {
      setPrompt(await improve(prompt.trim()));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const generate = async () => {
    setError(null);
    let text = prompt.trim();
    // the image model understands English best: Korean or empty prompts are written by EXAONE first
    if (!text || HAS_HANGUL.test(text)) {
      setBusy(text ? "프롬프트를 영어로 다듬는 중…" : "슬라이드에 맞는 프롬프트를 쓰는 중…");
      try {
        text = await improve(text);
        setPrompt(text);
      } catch (e) {
        setError((e as Error).message);
        setBusy(null);
        return;
      }
    }
    setBusy(null);
    const full = styleDef.suffix ? `${text}, ${styleDef.suffix}` : text;
    const fresh: Tile[] = Array.from({ length: count }, (_, i) => ({
      id: `${Date.now()}-${i}`,
      src: aiImageUrl(full, ratio, Math.floor(Math.random() * 2 ** 31)),
      prompt: text,
      status: i === 0 ? "loading" : "queued",
    }));
    // pictures load one after another (the free image service handles one request at a time)
    setTiles((t) => [...fresh, ...t.map((x) => (x.status === "loading" ? { ...x, status: "queued" as const } : x))]);
    setTab("ai");
  };

  /** A picture finished: record it and start the next queued one. */
  const settle = (id: string, ok: boolean) => {
    setTiles((list) => {
      const next = list.map((t) => (t.id === id ? { ...t, status: ok ? ("done" as const) : ("error" as const) } : t));
      if (!next.some((t) => t.status === "loading")) {
        const q = next.findIndex((t) => t.status === "queued");
        if (q >= 0) next[q] = { ...next[q], status: "loading" };
      }
      return next;
    });
    const tile = tiles.find((t) => t.id === id);
    if (ok && tile) {
      const list = [{ src: tile.src, prompt: tile.prompt, at: Date.now() }, ...readHistory().filter((h) => h.src !== tile.src)].slice(0, 48);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      } catch {}
      setHistory(list);
    }
  };

  const retry = (id: string) =>
    setTiles((list) => {
      const busyNow = list.some((t) => t.status === "loading");
      return list.map((t) =>
        t.id === id ? { ...t, id: `${t.id}r`, src: t.src.replace(/seed=\d+/, `seed=${Math.floor(Math.random() * 2 ** 31)}`), status: busyNow ? "queued" : "loading" } : t,
      );
    });

  const reset = () => {
    setPrompt("");
    setGroup("추천");
    setStyle("auto");
    setRatio(defaultRatio);
    setCount(1);
    setError(null);
  };

  const apply = (src: string, p: string) => onApply({ src, alt: p.slice(0, 140), credit: "AI 생성", source: "ai", prompt: p });

  const uniqueDeck = deckImages.filter((img, i) => deckImages.findIndex((x) => x.src === img.src) === i);
  const aiList: { id: string; src: string; prompt: string; tile?: Tile }[] = [
    ...tiles.map((t) => ({ id: t.id, src: t.src, prompt: t.prompt, tile: t })),
    ...history.filter((h) => !tiles.some((t) => t.src === h.src)).map((h) => ({ id: h.src, src: h.src, prompt: h.prompt })),
  ];

  return (
    <>
      <section className="mt-6">
        <h3 className="mb-2 text-[16px] font-bold text-[#1b2240]">프롬프트</h3>
        <div className="rounded-2xl border-2 border-[#dfe3ea] bg-white px-4 pb-3 pt-3 focus-within:border-[#2f6fe0]">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={6}
            maxLength={900}
            placeholder="만들고 싶은 이미지를 설명하세요. 비워 두면 슬라이드 내용에 맞춰 만들어요."
            className="block w-full resize-none bg-transparent text-[16px] leading-[1.55] text-[#1b2240] outline-none placeholder:text-[#9aa0b0]"
          />
          <div className="flex justify-end">
            <button
              onClick={onImprove}
              disabled={Boolean(busy)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-semibold text-[#1b2240] hover:bg-[#f1f3f7] disabled:opacity-50"
            >
              프롬프트 개선
              <WandIcon />
            </button>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h3 className="mb-3 text-[16px] font-bold text-[#1b2240]">아트 스타일</h3>
        <div className="flex flex-wrap gap-2">
          {STYLE_GROUPS.map((g) => (
            <button
              key={g}
              onClick={() => setGroup(g)}
              aria-pressed={group === g}
              className={`rounded-lg px-3.5 py-1.5 text-[15.5px] font-medium transition ${
                group === g ? "bg-[#dce5f5] text-[#1f4fb8]" : "bg-[#eef0f4] text-[#4b5163] hover:bg-[#e4e7ee]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {shownStyles.map((s) => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              aria-pressed={style === s.id}
              className={`rounded-xl border p-1.5 text-left transition ${
                style === s.id ? "border-[#2f6fe0] bg-[#f2f6fe] ring-1 ring-[#2f6fe0]" : "border-[#e4e7ee] hover:border-[#c9cfdb]"
              }`}
            >
              <span className="block aspect-[4/3] rounded-lg" style={{ background: s.swatch }} />
              <span className={`mt-1.5 flex items-center gap-1 truncate px-1 text-[13.5px] ${style === s.id ? "font-semibold text-[#1f4fb8]" : "text-[#4b5163]"}`}>
                {style === s.id && "✓ "}
                {s.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-2 block text-[16px] font-bold text-[#1b2240]">화면비</span>
          <Select value={ratio} onChange={(v) => setRatio(v as RatioId)} options={RATIOS.map((r) => ({ value: r.id, label: r.id }))} label="화면비" />
        </label>
        <label className="block">
          <span className="mb-2 block text-[16px] font-bold text-[#1b2240]">이미지</span>
          <Select value={String(count)} onChange={(v) => setCount(Number(v))} options={COUNTS.map((n) => ({ value: String(n), label: `${n}장` }))} label="이미지 수" />
        </label>
      </section>

      <button
        onClick={generate}
        disabled={Boolean(busy)}
        className="mt-6 flex h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#0b3fae] text-[18px] font-bold text-white transition hover:bg-[#0a3796] disabled:opacity-60"
      >
        {busy ?? "생성"}
      </button>
      <button
        onClick={reset}
        className="mt-2.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[#dfe3ea] text-[17px] font-semibold text-[#6b7183] hover:bg-[#f6f7fa]"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        기본값으로 재설정
      </button>
      {error && <p className="mt-3 rounded-xl bg-[#fff4f4] px-4 py-3 text-[14.5px] text-[#9b2c2c]">{error}</p>}
      {!aiKey && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-[#8a90a2]">
          무료 이미지 생성(Pollinations)을 키 없이 쓰는 중이에요. 45초에 1장씩 차례로 만들어지고, 구석에 작은 로고가 들어갈 수 있어요. .env.local에 POLLINATIONS_API_KEY를 넣으면 기다림 없이 더 좋은 모델로 만들어요.
        </p>
      )}

      <div role="tablist" className="mt-7 grid grid-cols-2 gap-2">
        {(
          [
            ["deck", "이 프레젠테이션"],
            ["ai", "AI 이미지"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`h-11 rounded-xl text-[16.5px] font-semibold transition ${tab === id ? "bg-[#dce5f5] text-[#1b2240]" : "text-[#2b3250] hover:bg-[#f1f3f7]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[13.5px] text-[#8a90a2]">
        {tab === "deck" ? "이 프레젠테이션에 쓰인 모든 이미지" : "이 브라우저에서 생성한 이미지 (최근 48장)"}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {tab === "deck"
          ? uniqueDeck.map((img) => (
              <Thumb key={img.src} src={img.src} alt={img.alt} selected={img.src === current.src} onPick={() => onApply(img)} />
            ))
          : aiList.map((it) =>
              it.tile && it.tile.status !== "done" ? (
                <PendingTile key={it.id} tile={it.tile} onSettle={settle} onRetry={() => retry(it.tile!.id)} />
              ) : (
                <Thumb key={it.id} src={it.src} alt={it.prompt} selected={it.src === current.src} onPick={() => apply(it.src, it.prompt)} />
              ),
            )}
      </div>
      {tab === "ai" && aiList.length === 0 && <p className="mt-6 text-center text-[14.5px] text-[#8a90a2]">아직 생성한 이미지가 없어요.</p>}
    </>
  );
}

function PendingTile({ tile, onSettle, onRetry }: { tile: Tile; onSettle: (id: string, ok: boolean) => void; onRetry: () => void }) {
  return (
    <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-[#eef1f6]">
      {tile.status === "loading" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tile.src} alt="" className="absolute size-0 opacity-0" onLoad={() => onSettle(tile.id, true)} onError={() => onSettle(tile.id, false)} />
      )}
      {tile.status === "error" ? (
        <div className="flex flex-col items-center gap-2 text-[13.5px] text-[#9b2c2c]">
          만들지 못했어요
          <button onClick={onRetry} className="rounded-full border border-[#e8b4b4] bg-white px-3 py-1 font-medium hover:bg-[#fff0f0]">
            다시 시도
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 text-[13.5px] text-[#6b7183]">
          <span className="size-6 animate-spin rounded-full border-2 border-[#c9d3e6] border-t-[#2f6fe0]" />
          {tile.status === "loading" ? "그리는 중…" : "대기 중"}
        </div>
      )}
    </div>
  );
}

function Thumb({ src, alt, selected, onPick, footer }: { src: string; alt: string; selected: boolean; onPick: () => void; footer?: ReactNode }) {
  return (
    <button
      onClick={onPick}
      title={alt}
      aria-pressed={selected}
      className={`group relative block overflow-hidden rounded-xl bg-[#eef1f6] text-left ${selected ? "ring-[3px] ring-[#2f6fe0]" : "hover:ring-2 hover:ring-[#9db8ef]"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      {selected && (
        <span className="absolute inset-0 grid place-items-center bg-black/30">
          <span className="grid size-10 place-items-center rounded-full bg-white/95 text-[20px] font-bold text-[#2f6fe0]">✓</span>
        </span>
      )}
      {footer}
    </button>
  );
}

function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <span className="relative block">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[52px] w-full appearance-none rounded-full border border-[#dfe3ea] bg-white pl-5 pr-10 text-[16.5px] text-[#1b2240] outline-none focus:border-[#2f6fe0]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#1b2240]" />
    </span>
  );
}

function WandIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m4 20 11-11M14 4v3M18 8h3M17 3l1.5 1.5M19 11l-1.5-1.5" />
      <path d="m13 10 1 1" />
    </svg>
  );
}

/* ------------------------------------------------------------------ Pexels / Pixabay */

function StockImages({
  source,
  current,
  defaultQuery,
  configured,
  onApply,
}: {
  source: Source;
  current: Img;
  defaultQuery: string;
  configured: boolean;
  onApply: (img: Img) => void;
}) {
  const [input, setInput] = useState(defaultQuery);
  const [query, setQuery] = useState(defaultQuery);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    const ac = new AbortController();
    const sp = new URLSearchParams({ q: query, page: String(page), sources: source });
    fetch(`/api/images?${sp}`, { signal: ac.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "이미지를 불러오지 못했어요.");
        return data as PhotoPage;
      })
      .then((data) => {
        setPhotos((p) => (page === 1 ? data.photos : [...p, ...data.photos.filter((x) => !p.some((y) => y.id === x.id))]));
        setMore(data.more.includes(source));
        setError(null);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (ac.signal.aborted) return;
        setError(e.message);
        setLoading(false);
      });
    return () => ac.abort();
  }, [query, page, source, configured]);

  const search = (q: string) => {
    setLoading(true);
    setPhotos([]);
    setPage(1);
    setQuery(q.trim());
  };

  if (!configured) {
    return (
      <p className="mt-6 rounded-xl bg-[#f6f7fa] px-4 py-4 text-[14.5px] leading-relaxed text-[#4b5163]">
        {SOURCES[source].label} API 키가 없어요. .env.local에 {SOURCES[source].envKey}를 넣고 서버를 다시 시작해 주세요.
      </p>
    );
  }

  return (
    <section className="mt-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search(input);
        }}
        className="flex h-[52px] items-center gap-2 rounded-full border border-[#dfe3ea] bg-white px-5 focus-within:border-[#2f6fe0]"
      >
        <SearchIcon size={18} />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`${SOURCES[source].label}에서 사진 검색`}
          aria-label="사진 검색"
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#9aa0b0]"
        />
      </form>
      <p className="mt-2 text-[12.5px] text-[#8a90a2]">
        {SOURCES[source].label} 제공 ·{" "}
        <a href={SOURCES[source].license} target="_blank" rel="noopener noreferrer" className="underline">
          {SOURCES[source].licenseName}
        </a>
      </p>

      {error && <p className="mt-3 rounded-xl bg-[#fff4f4] px-4 py-3 text-[14.5px] text-[#9b2c2c]">{error}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {photos.map((p) => (
          <Thumb
            key={p.id}
            src={p.src.grid}
            alt={p.alt}
            selected={current.src === p.src.preview}
            onPick={() => onApply({ src: p.src.preview, alt: p.alt, credit: p.photographer, source: p.source, link: p.url })}
            footer={
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2.5 pb-1.5 pt-5 text-[12px] text-white opacity-0 transition group-hover:opacity-100">
                {p.photographer}
              </span>
            }
          />
        ))}
        {loading && Array.from({ length: 4 }, (_, i) => <span key={i} className="aspect-[4/3] animate-pulse rounded-xl bg-[#eef1f6]" />)}
      </div>
      {!loading && photos.length === 0 && !error && <p className="mt-6 text-center text-[14.5px] text-[#8a90a2]">검색 결과가 없어요.</p>}
      {more && !loading && (
        <button
          onClick={() => {
            setLoading(true);
            setPage((n) => n + 1);
          }}
          className="mt-4 h-11 w-full rounded-full border border-[#dfe3ea] text-[15.5px] font-semibold text-[#1b2240] hover:bg-[#f6f7fa]"
        >
          더 보기
        </button>
      )}
    </section>
  );
}
