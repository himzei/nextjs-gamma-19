"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Img, Template } from "@/lib/templates/types";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, PlayIcon } from "../icons";
import SlideView from "../slides/SlideView";

export default function TemplateViewer({ template }: { template: Template }) {
  const { slides, theme } = template;
  const [index, setIndex] = useState(0);
  const [presenting, setPresenting] = useState(false);

  const last = slides.length - 1;
  const go = useCallback((i: number) => setIndex(Math.min(Math.max(i, 0), last)), [last]);
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, last)), [last]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  const startPresenting = async () => {
    setPresenting(true);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // fullscreen can be refused (e.g. iframes); the overlay still works
    }
  };
  const stopPresenting = useCallback(() => {
    setPresenting(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);

  // leaving browser fullscreen (Esc) also ends the presentation
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setPresenting(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        next();
      } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") go(0);
      else if (e.key === "End") go(last);
      else if (e.key === "Escape" && presenting) stopPresenting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, go, last, presenting, stopPresenting]);

  // keep the active thumbnail visible
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    thumbRefs.current[index]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [index]);

  const credits = uniqueImages(template);

  return (
    <>
      <div className="mx-auto max-w-[1600px] px-8 pb-16 pt-6">
        {/* header */}
        <header className="flex flex-wrap items-center gap-4">
          <Link
            href="/templates"
            className="flex items-center gap-2 rounded-full px-3 py-2 text-[15px] text-[#4b5163] transition hover:bg-[#eef1f6] hover:text-[#1b2240]"
          >
            <ArrowLeftIcon size={18} />
            모든 템플릿
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-[24px] font-bold tracking-[-0.02em] text-[#1b2240]">{template.title}</h1>
            <p className="text-[14px] text-[#8a90a2]">
              {template.category} · 슬라이드 {slides.length}장
            </p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={startPresenting}
              className="flex h-[46px] items-center gap-2 rounded-full border border-[#e4e7ee] bg-white px-5 text-[16px] font-semibold text-[#1b2240] transition hover:bg-[#f4f6fa]"
            >
              <PlayIcon size={16} />
              발표하기
            </button>
            <Link
              href={`/create/${template.slug}`}
              className="flex h-[46px] items-center rounded-full bg-[#1b2240] px-6 text-[16px] font-semibold text-white transition hover:bg-[#2b3460]"
            >
              이 템플릿 사용
            </Link>
          </div>
        </header>

        <div className="mt-6 flex gap-6">
          {/* thumbnails */}
          <nav
            aria-label="슬라이드 목록"
            className="sticky top-0 flex max-h-[calc(100dvh-200px)] w-[190px] shrink-0 flex-col gap-3 overflow-y-auto pb-2 pr-1"
          >
            {slides.map((s, i) => (
              <button
                key={i}
                ref={(el) => {
                  thumbRefs.current[i] = el;
                }}
                onClick={() => go(i)}
                aria-label={`슬라이드 ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className="flex items-start gap-2 text-left"
              >
                <span className={`w-5 shrink-0 pt-1 text-right text-[13px] ${i === index ? "font-semibold text-[#1d3f8f]" : "text-[#8a90a2]"}`}>
                  {i + 1}
                </span>
                <span
                  className={`block flex-1 overflow-hidden rounded-md ring-offset-2 ring-offset-[#fbfcfd] transition ${
                    i === index ? "ring-2 ring-[#4a72e0]" : "ring-1 ring-[#e1e4eb] hover:ring-[#b8c4dc]"
                  }`}
                >
                  <SlideView slide={s} theme={theme} />
                </span>
              </button>
            ))}
          </nav>

          {/* stage */}
          <section className="min-w-0 flex-1">
            <div className="mx-auto w-full" style={{ maxWidth: "calc((100dvh - 290px) * 16 / 9)" }}>
              <div className="overflow-hidden rounded-xl shadow-[0_10px_40px_rgba(20,30,60,0.16)] ring-1 ring-[#e1e4eb]">
                <SlideView slide={slides[index]} theme={theme} eager />
              </div>

              <div className="mt-5 flex items-center justify-center gap-4">
                <button
                  onClick={prev}
                  disabled={index === 0}
                  aria-label="이전 슬라이드"
                  className="grid size-11 place-items-center rounded-full border border-[#e1e4eb] bg-white text-[#1b2240] transition hover:bg-[#f2f4f8] disabled:opacity-40"
                >
                  <ChevronLeftIcon size={20} />
                </button>
                <span className="min-w-[64px] text-center text-[15px] tabular-nums text-[#4b5163]">
                  {index + 1} / {slides.length}
                </span>
                <button
                  onClick={next}
                  disabled={index === last}
                  aria-label="다음 슬라이드"
                  className="grid size-11 place-items-center rounded-full border border-[#e1e4eb] bg-white text-[#1b2240] transition hover:bg-[#f2f4f8] disabled:opacity-40"
                >
                  <ChevronRightIcon size={20} />
                </button>
              </div>

              {/* about */}
              <div className="mt-10 grid gap-8 border-t border-[#e8ebf1] pt-8 md:grid-cols-[1.4fr_1fr]">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#1b2240]">이 템플릿에 대해</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4b5163]">{template.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {template.tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-[#eef1f6] px-3 py-1 text-[13.5px] text-[#4b5163]">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
                {credits.length > 0 && (
                  <div>
                    <h2 className="text-[17px] font-semibold text-[#1b2240]">사진 출처</h2>
                    <ul className="mt-2 space-y-1 text-[14px] text-[#6b7183]">
                      {credits.map((img) => (
                        <li key={img.src}>
                          {img.credit} ·{" "}
                          <a href="https://www.pexels.com" target="_blank" rel="noopener noreferrer" className="hover:underline">
                            Pexels
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {presenting && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black">
          <div className="relative" style={{ width: "min(100vw, calc(100dvh * 16 / 9))" }}>
            <SlideView slide={slides[index]} theme={theme} eager />
            {/* click left third → back, elsewhere → forward */}
            <button aria-label="이전 슬라이드" onClick={prev} className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" />
            <button aria-label="다음 슬라이드" onClick={next} className="absolute inset-y-0 right-0 w-2/3 cursor-e-resize" />
          </div>
          <div className="absolute bottom-4 right-4 flex items-center gap-3 rounded-full bg-white/10 px-4 py-2 text-[14px] text-white/80 backdrop-blur">
            {index + 1} / {slides.length}
            <button onClick={stopPresenting} aria-label="발표 종료" className="rounded-full p-1 hover:bg-white/20">
              <CloseIcon size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function uniqueImages(template: Template): Img[] {
  const seen = new Map<string, Img>();
  for (const s of template.slides) {
    const img = "image" in s ? s.image : undefined;
    if (img && !seen.has(img.src)) seen.set(img.src, img);
  }
  return [...seen.values()];
}
