"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { slideTitle } from "@/lib/deck-types";
import type { Slide, Theme } from "@/lib/templates/types";
import { ChevronDownIcon, CloseIcon } from "../icons";
import SlideView from "../slides/SlideView";
import { QUALITY, RENDER_WIDTH, captureSlides, safeName, savePdf, savePng, savePptx, type Quality } from "./render";

type Tab = "share" | "export" | "embed";
type Kind = "pdf" | "pptx" | "gslides" | "png";
type Job = { kind: Kind; done: number; total: number; phase: "render" | "pack" | "done" | "error"; error?: string };

/** "{title} 공유하기": share / export (PDF · PowerPoint · Google Slides · PNG) / embed. */
export default function ShareDialog({
  title,
  slides,
  theme,
  current,
  onClose,
}: {
  title: string;
  slides: Slide[];
  theme: Theme;
  /** Index of the slide selected in the editor. */
  current: number;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("export");
  const [range, setRange] = useState<"all" | "current" | number>("all");
  const [quality, setQuality] = useState<Quality>("standard");
  const [job, setJob] = useState<Job | null>(null);
  const [rendering, setRendering] = useState<number[] | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const busy = job !== null && (job.phase === "render" || job.phase === "pack");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const pick = (): number[] => (range === "all" ? slides.map((_, i) => i) : range === "current" ? [current] : [range]);

  const run = async (kind: Kind) => {
    if (busy) return;
    const indexes = pick();
    setJob({ kind, done: 0, total: indexes.length, phase: "render" });
    setRendering(indexes);
    // let React mount the off-screen copies before capturing them
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const root = stage.current;
      if (!root) throw new Error("슬라이드를 준비하지 못했어요");
      const shots = await captureSlides(root, quality, (done, total) => setJob((j) => j && { ...j, done, total }));
      setJob((j) => j && { ...j, phase: "pack" });
      const name = safeName(title);
      if (kind === "pdf") await savePdf(shots, quality, name);
      else if (kind === "pptx" || kind === "gslides") await savePptx(shots, quality, name);
      else await savePng(shots, name, indexes.map((i) => i + 1));
      setJob((j) => j && { ...j, phase: "done" });
    } catch (e) {
      console.error(e);
      setJob((j) => j && { ...j, phase: "error", error: e instanceof Error ? e.message : "내보내기에 실패했어요" });
    } finally {
      setRendering(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#1b2240]/35 p-6 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="share-title" className="flex max-h-[92vh] w-[1150px] max-w-full flex-col rounded-2xl bg-white shadow-[0_24px_80px_rgba(20,30,60,0.35)]">
        {/* header */}
        <div className="flex items-center gap-3 px-8 pt-6">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          <h2 id="share-title" className="min-w-0 truncate text-[24px] font-bold text-[#1b2240]">
            {title} 공유하기
          </h2>
          <button onClick={onClose} disabled={busy} aria-label="닫기" className="ml-auto grid size-10 place-items-center rounded-full hover:bg-[#f2f4f8] disabled:opacity-40">
            <CloseIcon size={22} />
          </button>
        </div>
        <div className="mx-8 mt-4 h-0.5 bg-[#eceef3]">
          <div className="h-full w-20 bg-[#2f6fe0]" />
        </div>
        <p className="px-8 pt-4 text-[16px] text-[#5b6175]">이 프레젠테이션은 비공개입니다.</p>

        <div className="flex min-h-0 flex-1 gap-0 overflow-hidden px-8 pb-8 pt-4">
          {/* left nav */}
          <nav className="w-[270px] shrink-0 border-r border-[#eceef3] pr-5" aria-label="공유 방법">
            <NavBtn active={tab === "share"} onClick={() => setTab("share")} icon={<path d="M15 5l5 5-5 5M20 10H10a6 6 0 0 0-6 6v2" />}>
              공유
            </NavBtn>
            <NavBtn active={tab === "export"} onClick={() => setTab("export")} icon={<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />}>
              내보내기
            </NavBtn>
            <NavBtn active={tab === "embed"} onClick={() => setTab("embed")} icon={<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" />}>
              임베드
            </NavBtn>
          </nav>

          <div className="min-w-0 flex-1 overflow-y-auto pl-6">
            {tab === "export" ? (
              <>
                <p className="text-[16.5px] leading-relaxed text-[#2b3250]">
                  <b>{title}</b>의 정적 사본을 다운로드하고 다른 사람에게 공유해보세요.
                </p>

                <RangeSelect slides={slides} current={current} value={range} onChange={setRange} disabled={busy} />

                <h3 className="mt-6 text-[16px] text-[#2b3250]">내보내기 품질</h3>
                <div className="mt-3 grid grid-cols-3 gap-3" role="radiogroup" aria-label="내보내기 품질">
                  {(Object.keys(QUALITY) as Quality[]).map((q) => (
                    <button
                      key={q}
                      role="radio"
                      aria-checked={quality === q}
                      disabled={busy}
                      onClick={() => setQuality(q)}
                      className={`rounded-xl border px-4 py-3.5 text-left transition ${
                        quality === q ? "border-[#2f6fe0] bg-[#eef4fe] ring-1 ring-[#2f6fe0]" : "border-[#e1e4eb] hover:border-[#b8c4dc]"
                      }`}
                    >
                      <span className="block text-[16px] font-semibold text-[#1b2240]">{QUALITY[q].label}</span>
                      <span className="mt-1 block text-[13.5px] text-[#6b7183]">
                        {QUALITY[q].hint} · {RENDER_WIDTH * QUALITY[q].scale}×{720 * QUALITY[q].scale}
                      </span>
                    </button>
                  ))}
                </div>

                <h3 className="mt-6 text-[16px] text-[#2b3250]">내보내기 유형</h3>
                <ul className="mt-3 space-y-2.5">
                  {(
                    [
                      ["pdf", "PDF로 내보내기", "#fdecec", <PdfGlyph key="i" />],
                      ["pptx", "PowerPoint로 내보내기", "#fdeee6", <PptGlyph key="i" />],
                      ["gslides", "Google Slides로 내보내기", "#fdf5d9", <SlidesGlyph key="i" />],
                      ["png", "PNG로 내보내기", "#efeafd", <PngGlyph key="i" />],
                    ] as const
                  ).map(([kind, label, tint, glyph]) => (
                    <li key={kind}>
                      <ExportRow
                        label={label}
                        tint={tint}
                        glyph={glyph}
                        job={job?.kind === kind ? job : null}
                        disabled={busy}
                        onClick={() => run(kind)}
                        note={
                          kind === "pptx"
                            ? "슬라이드마다 한 장의 이미지로 들어가고, 슬라이드 글은 발표자 노트에 담겨요."
                            : kind === "gslides"
                              ? "PowerPoint 파일을 받은 뒤 Google Slides의 파일 › 가져오기로 열어 주세요."
                              : kind === "png" && pick().length > 1
                                ? "여러 장은 ZIP 파일 하나로 받아요."
                                : undefined
                        }
                      />
                      {kind === "gslides" && job?.kind === "gslides" && job.phase === "done" && (
                        <a
                          href="https://docs.google.com/presentation/u/0/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-[88px] mt-1.5 inline-block text-[14px] font-medium text-[#2f6fe0] hover:underline"
                        >
                          Google Slides 열기 ↗
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <Unavailable tab={tab} onExport={() => setTab("export")} />
            )}
          </div>
        </div>
      </div>

      {/* off-screen copies at a fixed size for capture */}
      {rendering && (
        <div ref={stage} aria-hidden="true" style={{ position: "fixed", left: -20000, top: 0, width: RENDER_WIDTH, pointerEvents: "none" }}>
          {rendering.map((i) => (
            <div key={i} data-export-slide="" style={{ width: RENDER_WIDTH }}>
              <SlideView slide={slides[i]} theme={theme} eager />
            </div>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ parts */

function NavBtn({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`mb-1.5 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-[17px] font-semibold transition ${
        active ? "bg-[#d9e8fd] text-[#1b2240]" : "text-[#2b3250] hover:bg-[#f2f4f8]"
      }`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {icon}
      </svg>
      {children}
    </button>
  );
}

function RangeSelect({
  slides,
  current,
  value,
  onChange,
  disabled,
}: {
  slides: Slide[];
  current: number;
  value: "all" | "current" | number;
  onChange: (v: "all" | "current" | number) => void;
  disabled: boolean;
}) {
  return (
    <div className="relative mt-4 w-[400px] max-w-full">
      <select
        aria-label="내보낼 슬라이드"
        value={String(value)}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "all" || v === "current" ? v : Number(v));
        }}
        className="h-[52px] w-full appearance-none rounded-full border border-[#e1e4eb] bg-white pl-5 pr-12 text-[18px] font-semibold text-[#1b2240] hover:border-[#b8c4dc]"
      >
        <option value="all">전체 슬라이드 ({slides.length}장)</option>
        <option value="current">현재 슬라이드 ({current + 1}번)</option>
        {slides.map((s, i) => (
          <option key={i} value={i}>
            {i + 1}. {slideTitle(s).replace(/\*\*/g, "").slice(0, 40)}
          </option>
        ))}
      </select>
      <ChevronDownIcon size={20} className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[#1b2240]" />
    </div>
  );
}

function ExportRow({
  label,
  tint,
  glyph,
  job,
  disabled,
  onClick,
  note,
}: {
  label: string;
  tint: string;
  glyph: ReactNode;
  job: Job | null;
  disabled: boolean;
  onClick: () => void;
  note?: string;
}) {
  const running = job && (job.phase === "render" || job.phase === "pack");
  const pct = job ? (job.phase === "render" ? Math.round((job.done / Math.max(job.total, 1)) * 90) : job.phase === "pack" ? 95 : 100) : 0;
  const status = !job
    ? note
    : job.phase === "render"
      ? `슬라이드 ${Math.min(job.done + 1, job.total)}/${job.total} 그리는 중…`
      : job.phase === "pack"
        ? "파일 만드는 중…"
        : job.phase === "done"
          ? "다운로드를 시작했어요"
          : `실패: ${job.error}`;

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group relative flex w-full items-stretch overflow-hidden rounded-xl border border-[#e8eaf0] bg-[#f5f6f8] text-left transition hover:border-[#c9d2e3] hover:bg-[#eef0f4] disabled:cursor-not-allowed"
    >
      <span className="grid w-[72px] shrink-0 place-items-center" style={{ background: tint }}>
        {glyph}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-5 py-4">
        <span className="text-[17px] text-[#1b2240]">{label}</span>
        {status && (
          <span className={`mt-0.5 text-[13.5px] ${job?.phase === "error" ? "text-[#c0392b]" : job?.phase === "done" ? "text-[#1f8a4c]" : "text-[#6b7183]"}`}>
            {status}
          </span>
        )}
      </span>
      <span className="grid w-16 place-items-center text-[#2b3250]">
        {running ? (
          <span className="size-5 animate-spin rounded-full border-2 border-[#c9d6ee] border-t-[#2f6fe0]" />
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
          </svg>
        )}
      </span>
      {job && job.phase !== "error" && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-[#e3ebfa]">
          <span className="block h-full bg-[#2f6fe0] transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
  );
}

function Unavailable({ tab, onExport }: { tab: Exclude<Tab, "export">; onExport: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#d7dce6] bg-[#fafbfd] px-6 py-8">
      <p className="text-[17px] font-semibold text-[#1b2240]">{tab === "share" ? "링크 공유" : "웹사이트에 임베드"}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-[#5b6175]">
        이 프레젠테이션은 아직 서버에 저장되지 않아 {tab === "share" ? "공유 링크를" : "임베드 코드를"} 만들 수 없어요. 대신 PDF·PowerPoint·PNG 파일로 내보내 전달할 수 있어요.
      </p>
      <button onClick={onExport} className="mt-4 rounded-full bg-[#2f6fe0] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[#2560cc]">
        파일로 내보내기
      </button>
    </div>
  );
}

/* Simple generic file-type glyphs. */
function PdfGlyph() {
  return (
    <span className="grid size-9 place-items-center rounded-md bg-[#e5322d] text-[10.5px] font-black tracking-tight text-white">PDF</span>
  );
}
function PptGlyph() {
  return <span className="grid size-9 place-items-center rounded-full bg-[#d4592f] text-[17px] font-black text-white">P</span>;
}
function SlidesGlyph() {
  return (
    <svg width="30" height="36" viewBox="0 0 30 36" aria-hidden="true">
      <path d="M3 0h17l10 10v23a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#f4b400" />
      <path d="M20 0v7a3 3 0 0 0 3 3h7z" fill="#f8d36b" />
      <rect x="7" y="16" width="16" height="11" rx="1.5" fill="none" stroke="#fff" strokeWidth="2.4" />
    </svg>
  );
}
function PngGlyph() {
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
      <rect x="1" y="1" width="32" height="28" rx="4" fill="#7c5cf0" />
      <circle cx="11" cy="10" r="3.2" fill="#fff" />
      <path d="M4 25l9-9 6 6 4-4 8 7z" fill="#fff" />
    </svg>
  );
}
