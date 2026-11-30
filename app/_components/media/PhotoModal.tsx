"use client";

import Image from "next/image";
import { useEffect } from "react";
import { SOURCES, type Photo } from "@/lib/images-types";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ExternalLinkIcon } from "../icons";

type Props = {
  photo: Photo;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
};

export default function PhotoModal({ photo, onClose, onPrev, onNext }: Props) {
  const source = SOURCES[photo.source];

  // Esc closes, ←/→ step through photos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev?.();
      else if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.alt || "이미지 미리보기"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1020]/70 p-6 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-full w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* image */}
        <div
          className="relative flex min-w-0 flex-1 items-center justify-center"
          style={{ backgroundColor: photo.avgColor }}
        >
          <Image
            key={photo.id}
            src={photo.src.preview}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            unoptimized
            className="max-h-[80vh] w-auto object-contain"
          />
          {onPrev && (
            <NavButton side="left" onClick={onPrev} label="이전 이미지">
              <ChevronLeftIcon size={22} />
            </NavButton>
          )}
          {onNext && (
            <NavButton side="right" onClick={onNext} label="다음 이미지">
              <ChevronRightIcon size={22} />
            </NavButton>
          )}
        </div>

        {/* details */}
        <aside className="flex w-[320px] shrink-0 flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-[#8a90a2]">사진작가</p>
              <a
                href={photo.photographerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-[17px] font-semibold text-[#1b2240] hover:underline"
              >
                {photo.photographer}
              </a>
            </div>
            <button
              onClick={onClose}
              aria-label="닫기"
              className="grid size-9 shrink-0 place-items-center rounded-full text-[#1b2240] hover:bg-[#f2f4f8]"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          {photo.alt && <p className="text-[15px] leading-relaxed text-[#4b5163]">{photo.alt}</p>}

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
            <dt className="text-[#8a90a2]">원본 크기</dt>
            <dd className="text-[#1b2240]">
              {photo.width.toLocaleString()} × {photo.height.toLocaleString()}
            </dd>
            <dt className="text-[#8a90a2]">출처</dt>
            <dd className="text-[#1b2240]">{source.label}</dd>
            <dt className="text-[#8a90a2]">라이선스</dt>
            <dd>
              <a href={source.license} target="_blank" rel="noopener noreferrer" className="text-[#2d5fd8] hover:underline">
                {source.licenseName}
              </a>
            </dd>
          </dl>

          <div className="mt-auto flex flex-col gap-2.5">
            <a
              href={photo.src.full}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 items-center justify-center rounded-xl bg-[#1b2240] text-[15px] font-semibold text-white hover:bg-[#2b3460]"
            >
              {/* Pixabay standard keys only expose up to 1280px, not the original file */}
              {photo.source === "pexels" ? "원본 이미지 열기" : "고해상도 이미지 열기"}
            </a>
            <a
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e1e4eb] text-[15px] font-semibold text-[#1b2240] hover:bg-[#f6f7fa]"
            >
              {source.label}에서 보기
              <ExternalLinkIcon size={16} />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}

function NavButton({
  side,
  onClick,
  label,
  children,
}: {
  side: "left" | "right";
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1b2240] shadow hover:bg-white ${
        side === "left" ? "left-4" : "right-4"
      }`}
    >
      {children}
    </button>
  );
}
