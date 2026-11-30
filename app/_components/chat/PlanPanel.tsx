"use client";

import { useEffect, useRef, useState } from "react";
import type { Outline, OutlineCard } from "@/lib/outline-types";
import { CloseIcon, MoreIcon, PlusIcon, SparklesIcon } from "../icons";
import Squiggle from "./Squiggle";

export type OutlineState = {
  status: "thinking" | "writing" | "done" | "error";
  outline: Outline;
  /** Number of cards asked for; drives placeholders. */
  expected: number;
  startedAt: number;
  error?: string;
};

/* number column tints, cycling like the reference (blue → lavender → pink) */
const TINTS = ["#eef3ff", "#f3f0ff", "#fdf0f7"];

/** "플랜": the outline as numbered cards, editable once written. */
export default function PlanPanel({
  state,
  onEdit,
  onRegenerate,
  onGenerate,
  generating,
  onClose,
}: {
  state: OutlineState;
  onEdit: (o: Outline) => void;
  onRegenerate: () => void;
  /** "생성": turn the plan into slides. */
  onGenerate: () => void;
  /** Slides are being generated from this plan. */
  generating: boolean;
  onClose: () => void;
}) {
  const { status, outline, expected } = state;
  const busy = status === "thinking" || status === "writing";
  const written = outline.cards.length;
  const slots = busy ? Math.max(expected, written) : written;
  const elapsed = useElapsed(state.startedAt, busy);

  const setCards = (cards: OutlineCard[]) => onEdit({ ...outline, cards });
  const update = (i: number, card: OutlineCard) => setCards(outline.cards.map((c, k) => (k === i ? card : c)));
  const insert = (at: number) =>
    setCards([...outline.cards.slice(0, at), { title: "새 카드", bullets: [""] }, ...outline.cards.slice(at)]);
  const merge = (i: number) => {
    const [a, b] = [outline.cards[i], outline.cards[i + 1]];
    setCards([
      ...outline.cards.slice(0, i),
      { title: a.title, bullets: [...a.bullets, ...(b.title ? [b.title] : []), ...b.bullets].filter(Boolean) },
      ...outline.cards.slice(i + 2),
    ]);
  };
  const duplicate = (i: number) =>
    setCards([...outline.cards.slice(0, i + 1), structuredClone(outline.cards[i]), ...outline.cards.slice(i + 1)]);
  const remove = (i: number) => setCards(outline.cards.filter((_, k) => k !== i));

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white transition-[border-color,box-shadow] ${
        busy
          ? "border-2 border-[#8fb6f2] shadow-[0_0_0_4px_rgba(120,165,240,0.12)]"
          : "border border-[#e4e7ee] shadow-[0_2px_10px_rgba(20,30,60,0.06)]"
      }`}
    >
      {/* floating status */}
      {busy && (
        <div className="pointer-events-none absolute inset-x-0 top-4 z-20 flex justify-center">
          <div className="card-in flex items-center gap-3 rounded-full border-2 border-[#b8d0f6] bg-white px-6 py-3 shadow-[0_6px_20px_rgba(40,80,160,0.18)]">
            <Squiggle width={36} />
            <span className="bg-linear-to-r from-[#5b9cf5] to-[#1d4fd8] bg-clip-text text-[18px] font-semibold text-transparent">
              개요 작성 중
            </span>
            <span className="text-[14px] tabular-nums text-[#8a90a2]">{elapsed}초</span>
          </div>
        </div>
      )}

      <div className="absolute right-3 top-3 z-20">
        <button onClick={onClose} aria-label="플랜 닫기" className="grid size-9 place-items-center rounded-full text-[#6b7183] hover:bg-[#f2f4f8]">
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1180px] px-12 pb-36 pt-20">
          {status === "error" && (
            <div className="mb-6 rounded-2xl border border-[#f3d0d0] bg-[#fff6f6] px-5 py-4 text-[15.5px] text-[#9b2c2c]">
              {state.error}
              <button
                onClick={onRegenerate}
                className="ml-3 rounded-full border border-[#e8b4b4] bg-white px-3 py-1 text-[14px] font-medium hover:bg-[#fff0f0]"
              >
                다시 시도
              </button>
            </div>
          )}

          {outline.title ? (
            <input
              value={outline.title}
              readOnly={busy}
              onChange={(e) => onEdit({ ...outline, title: e.target.value })}
              aria-label="전체 제목"
              className="card-in mb-6 w-full rounded-lg bg-transparent px-1 text-[28px] font-bold tracking-[-0.01em] outline-none focus:bg-[#f7f8fb]"
            />
          ) : (
            busy && <div className="skeleton mb-6 h-10 w-1/2 rounded-lg" />
          )}

          <ol>
            {Array.from({ length: slots }, (_, i) => {
              const card = outline.cards[i];
              if (!card) {
                return (
                  <li key={`sk-${i}`} aria-hidden="true" className="mb-5">
                    <div className="skeleton h-[104px] rounded-xl" style={{ animationDelay: `${i * 120}ms` }} />
                  </li>
                );
              }
              const editable = !busy && !generating;
              return (
                <li key={`card-${i}`} className="group/card">
                  <PlanCard
                    index={i}
                    card={card}
                    live={status === "writing" && i === written - 1}
                    editable={editable}
                    onChange={(c) => update(i, c)}
                    menu={
                      editable
                        ? [
                            { label: "위에 카드 추가", run: () => insert(i) },
                            { label: "아래에 카드 추가", run: () => insert(i + 1) },
                            { label: "복제", run: () => duplicate(i) },
                            ...(outline.cards.length > 1 ? [{ label: "삭제", run: () => remove(i), danger: true }] : []),
                          ]
                        : undefined
                    }
                  />
                  {/* between cards: insert / merge */}
                  {editable && i < written - 1 ? (
                    <div className="group/gap relative flex h-5 items-center">
                      <div className="h-0.5 w-full rounded bg-[#a9c4f2] opacity-0 transition group-hover/gap:opacity-100" />
                      <div className="absolute left-1/2 flex -translate-x-1/2 gap-1.5 opacity-0 transition group-hover/gap:opacity-100">
                        <button
                          onClick={() => insert(i + 1)}
                          aria-label={`${i + 1}번 카드 뒤에 추가`}
                          className="grid size-8 place-items-center rounded-full bg-[#4a7ae8] text-white shadow hover:bg-[#3a68d6]"
                        >
                          <PlusIcon size={16} />
                        </button>
                        <button
                          onClick={() => merge(i)}
                          className="h-8 rounded-full bg-[#4a7ae8] px-3.5 text-[14px] font-semibold text-white shadow hover:bg-[#3a68d6]"
                        >
                          병합
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="h-5" />
                  )}
                </li>
              );
            })}
          </ol>

          {status === "done" && !generating && (
            <button
              onClick={() => insert(outline.cards.length)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#cfd6e4] py-4 text-[16px] text-[#4b5163] hover:bg-[#f7f8fb]"
            >
              <PlusIcon size={18} />
              카드 추가
            </button>
          )}
        </div>
      </div>

      {status === "done" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-linear-to-t from-white via-white/90 to-transparent pb-6 pt-12">
          <button
            onClick={onRegenerate}
            disabled={generating}
            className="pointer-events-auto h-[52px] rounded-full border border-[#dfe3eb] bg-white px-6 text-[16px] font-semibold shadow-sm hover:bg-[#f4f6fa] disabled:opacity-50"
          >
            다시 만들기
          </button>
          <button
            onClick={onGenerate}
            disabled={generating || outline.cards.length === 0}
            className="pointer-events-auto flex h-[60px] items-center gap-3 rounded-full bg-linear-to-r from-[#0b2566] via-[#1f4fa8] to-[#7bb8f2] px-28 text-[22px] font-bold text-white shadow-[0_8px_24px_rgba(20,60,150,0.25)] transition hover:brightness-110 disabled:opacity-60"
          >
            <SparklesIcon size={24} />
            {generating ? "생성 중" : "생성"}
          </button>
        </div>
      )}
    </div>
  );
}

export function useElapsed(startedAt: number, running: boolean) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  return Math.max(0, Math.round((now - startedAt) / 1000));
}

type MenuItem = { label: string; run: () => void; danger?: boolean };

function PlanCard({
  index,
  card,
  live,
  editable,
  onChange,
  menu,
}: {
  index: number;
  card: OutlineCard;
  live: boolean;
  editable: boolean;
  onChange: (c: OutlineCard) => void;
  menu?: MenuItem[];
}) {
  const setBullet = (j: number, v: string) => onChange({ ...card, bullets: card.bullets.map((b, k) => (k === j ? v : b)) });

  return (
    <div className="card-in relative">
      {menu && <CardMenu items={menu} />}
      <div
        className={`flex overflow-hidden rounded-xl border bg-white shadow-[0_1px_3px_rgba(20,30,60,0.06)] transition ${
          live ? "border-[#b9cdf5] shadow-[0_0_0_4px_rgba(74,122,232,0.10)]" : "border-[#e6e8ee] group-hover/card:border-[#d3dae8]"
        }`}
      >
        <div className="grid w-[76px] shrink-0 place-items-center text-[19px] font-semibold text-[#4f46c8]" style={{ background: TINTS[index % TINTS.length] }}>
          {index + 1}
        </div>
        <div className="min-w-0 flex-1 px-6 py-5">
          <input
            value={card.title}
            readOnly={!editable}
            onChange={(e) => onChange({ ...card, title: e.target.value })}
            aria-label={`카드 ${index + 1} 제목`}
            className="w-full rounded bg-transparent text-[24px] font-bold tracking-[-0.01em] text-[#1b2240] outline-none focus:bg-[#f7f8fb]"
          />
          <ul className="mt-2.5 space-y-1">
            {card.bullets.map((b, j) => (
              <li key={j} className="flex items-start gap-3 text-[17px] text-[#2b3250]">
                <span className="mt-[11px] size-[5px] shrink-0 rounded-full bg-[#2b3250]" />
                <input
                  value={b}
                  readOnly={!editable}
                  onChange={(e) => setBullet(j, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && editable) {
                      e.preventDefault();
                      onChange({ ...card, bullets: [...card.bullets.slice(0, j + 1), "", ...card.bullets.slice(j + 1)] });
                    }
                  }}
                  onBlur={() =>
                    !b.trim() && card.bullets.length > 1 && onChange({ ...card, bullets: card.bullets.filter((_, k) => k !== j) })
                  }
                  aria-label={`카드 ${index + 1} 요점 ${j + 1}`}
                  className="min-w-0 flex-1 rounded bg-transparent py-0.5 leading-relaxed outline-none focus:bg-[#f7f8fb]"
                />
              </li>
            ))}
          </ul>
          {live && <span className="caret ml-5 inline-block h-5 w-0.5 translate-y-1 bg-[#4a7ae8]" aria-hidden="true" />}
        </div>
      </div>
    </div>
  );
}

function CardMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="absolute -left-11 top-3 z-10">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="카드 메뉴"
        aria-expanded={open}
        className={`grid h-9 w-8 place-items-center rounded-lg border border-[#e1e4eb] bg-white text-[#4b5163] shadow-sm transition hover:bg-[#f4f6fa] ${
          open ? "opacity-100" : "opacity-0 focus:opacity-100 group-hover/card:opacity-100"
        }`}
      >
        <MoreIcon size={16} className="rotate-90" />
      </button>
      {open && (
        <ul role="menu" className="absolute left-0 top-10 w-40 rounded-xl border border-[#e4e7ee] bg-white p-1 shadow-[0_12px_32px_rgba(20,30,60,0.16)]">
          {items.map((it) => (
            <li key={it.label}>
              <button
                role="menuitem"
                onClick={() => {
                  it.run();
                  setOpen(false);
                }}
                className={`w-full rounded-lg px-3 py-2 text-left text-[14.5px] hover:bg-[#f4f6fa] ${it.danger ? "text-[#c0392b]" : ""}`}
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
