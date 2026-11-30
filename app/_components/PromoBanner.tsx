"use client";

import { useState } from "react";
import { CloseIcon } from "./icons";

export default function PromoBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className="relative flex h-[58px] shrink-0 items-center overflow-hidden bg-[#183a8c] pl-3 pr-3 text-white">
      {/* clouds on the right */}
      <Clouds />

      <div className="relative z-10 flex min-w-0 items-center gap-3">
        <span className="shrink-0 rounded-full border border-white/80 px-3 py-[3px] text-[17px] font-bold tracking-tight">
          블랙 프라이데이
        </span>
        <strong className="shrink-0 text-[17px] font-bold tracking-tight">
          연간 요금제 30% 할인
        </strong>
        <span className="ml-3 hidden truncate text-[14.5px] text-white/90 lg:inline">
          12월 4일까지 Plus, Pro 또는 Ultra 로 업그레이드하고 연중 내내 할인받으세요
        </span>
      </div>

      <div className="relative z-10 ml-auto flex items-center gap-3">
        <button className="rounded-full bg-white px-3.5 py-1.5 text-[14.5px] font-bold text-[#1b2240] shadow-[0_2px_8px_rgba(0,0,0,0.15)] transition hover:bg-[#f2f4fa]">
          30% 할인받기
        </button>
        <button
          aria-label="배너 닫기"
          onClick={() => setOpen(false)}
          className="grid size-8 place-items-center rounded-full bg-[#1b2a55] text-white transition hover:bg-[#0f1a3a]"
        >
          <CloseIcon size={18} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}

function Clouds() {
  return (
    <svg
      className="pointer-events-none absolute right-0 top-0 h-full w-[640px]"
      viewBox="0 0 640 58"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#183a8c" stopOpacity="0" />
          <stop offset="0.35" stopColor="#5f7fd0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#a9b9ec" />
        </linearGradient>
        <radialGradient id="cloud" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#f6eef8" />
          <stop offset="1" stopColor="#e5d6ee" />
        </radialGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <rect width="640" height="58" fill="url(#sky)" />
      <g filter="url(#soft)" fill="url(#cloud)">
        <ellipse cx="200" cy="62" rx="70" ry="18" />
        <ellipse cx="260" cy="56" rx="40" ry="22" />
        <ellipse cx="330" cy="60" rx="60" ry="20" />
        <ellipse cx="400" cy="40" rx="34" ry="26" />
        <ellipse cx="440" cy="22" rx="30" ry="22" />
        <ellipse cx="480" cy="30" rx="34" ry="26" />
        <ellipse cx="520" cy="12" rx="30" ry="20" />
        <ellipse cx="560" cy="34" rx="44" ry="30" />
        <ellipse cx="610" cy="20" rx="40" ry="30" />
        <ellipse cx="500" cy="60" rx="90" ry="22" />
        <ellipse cx="610" cy="58" rx="60" ry="20" />
      </g>
      <g fill="#f3c4d6" opacity="0.5" filter="url(#soft)">
        <ellipse cx="430" cy="50" rx="40" ry="8" />
        <ellipse cx="560" cy="56" rx="50" ry="8" />
      </g>
    </svg>
  );
}
