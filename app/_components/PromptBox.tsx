"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  ArrowUpIcon,
  DotsCluster,
  FileTextIcon,
  ImageIcon,
  ImagesIcon,
  ImportIcon,
  MicIcon,
  PhoneIcon,
  PlusIcon,
  StackIcon,
  WandIcon,
  WindowIcon,
} from "./icons";

const types: { label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { label: "프레젠테이션", Icon: StackIcon },
  { label: "문서", Icon: FileTextIcon },
  { label: "웹 페이지", Icon: WindowIcon },
  { label: "캐러셀", Icon: PhoneIcon },
  { label: "이미지", Icon: ImageIcon },
  { label: "다듬기", Icon: WandIcon },
  { label: "가져오기", Icon: ImportIcon },
];

const PLACEHOLDER =
  "이 프레젠테이션을 임원이 2분 안에 읽을 수 있는 한 페이지 문서로 요약해 주세요. 목표, 세 가지 핵심 사항, 필요한 결정 사항만 남겨 주세요.";

export default function PromptBox() {
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const canSend = text.trim().length > 0;
  const router = useRouter();

  return (
    <div className="flex w-full flex-col items-center">
      {/* input card with soft gradient glow */}
      <div className="relative w-full max-w-[880px]">
        <div
          aria-hidden="true"
          className="absolute -inset-[6px] rounded-[32px] bg-linear-to-r from-[#d6e1fb] via-[#ebe3fb] to-[#fbdbe8] opacity-80 blur-[10px]"
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSend) return;
            const params = new URLSearchParams({ q: text.trim() });
            if (selected) params.set("format", selected);
            router.push(`/chat?${params}`);
          }}
          className="relative flex min-h-[160px] flex-col rounded-[26px] border border-[#cdd8f2] bg-white px-6 pb-4 pt-5 focus-within:border-[#a9bdf0]"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={PLACEHOLDER}
            rows={2}
            className="w-full flex-1 resize-none break-keep bg-transparent text-[18px] leading-[1.6] text-[#1b2240] outline-none placeholder:text-[#9aa0ae]"
          />
          <div className="mt-3 flex items-center">
            <button
              type="button"
              aria-label="첨부"
              className="grid size-[46px] place-items-center rounded-full border border-[#e1e4eb] text-[#1b2240] transition hover:bg-[#f4f6fa]"
            >
              <PlusIcon size={22} />
            </button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="이미지 추가"
                className="grid size-10 place-items-center rounded-full text-[#1b2240] transition hover:bg-[#f4f6fa]"
              >
                <ImagesIcon size={22} />
              </button>
              <button
                type="button"
                className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[17px] font-medium text-[#7c3aed] transition hover:bg-[#f5f1fe]"
              >
                <DotsCluster size={18} />
                표준
              </button>
              <button
                type="button"
                aria-label="음성 입력"
                className="ml-1 grid size-[46px] place-items-center rounded-full border border-[#e1e4eb] text-[#1b2240] transition hover:bg-[#f4f6fa]"
              >
                <MicIcon size={20} />
              </button>
              <button
                type="submit"
                aria-label="생성"
                disabled={!canSend}
                className={`grid size-12 place-items-center rounded-full transition ${
                  canSend
                    ? "bg-[#1b2240] text-white hover:bg-[#2b3460]"
                    : "bg-[#e6e8ed] text-[#8a90a2]"
                }`}
              >
                <ArrowUpIcon size={22} strokeWidth={2} />
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* content type pills */}
      <div className="mt-8 flex flex-wrap justify-center gap-[14px]">
        {types.map(({ label, Icon }) => {
          const active = selected === label;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setSelected(active ? null : label)}
              className={`flex h-[52px] items-center gap-2.5 rounded-full border px-6 text-[18px] font-medium text-[#1b2240] transition ${
                active
                  ? "border-[#9db4ee] bg-[#eef3fd]"
                  : "border-[#e4e7ee] bg-white hover:bg-[#f6f7fa]"
              }`}
            >
              <Icon size={22} />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
