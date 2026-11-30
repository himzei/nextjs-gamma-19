"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { LANGUAGES } from "@/lib/setup-types";
import type { Template } from "@/lib/templates/types";
import {
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  CloseIcon,
  DotsCluster,
  FileTextIcon,
  GlobeIcon,
  ImagesIcon,
  LayersIcon,
  MicIcon,
  PaletteIcon,
  PhoneIcon,
  PlusIcon,
  SparkleIcon,
  StackIcon,
  WindowIcon,
} from "../icons";
import SlideView from "../slides/SlideView";

const FORMATS: { label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { label: "프레젠테이션", Icon: StackIcon },
  { label: "문서", Icon: FileTextIcon },
  { label: "웹 페이지", Icon: WindowIcon },
  { label: "캐러셀", Icon: PhoneIcon },
];

const EXAMPLES: Record<Template["category"], string[]> = {
  연구: [
    "도심 열섬 완화를 위한 옥상 녹화 실증 연구 제안",
    "가정용 수소 연료전지 보급 가능성 평가",
    "해양 미세플라스틱 측정 방법 비교 연구",
  ],
  교육: [
    "초등학교 4학년을 위한 물의 순환 수업",
    "고등학생 대상 복리 이자의 원리 설명",
    "중학생을 위한 광합성 실험 안내",
  ],
  마케팅: [
    "동네 독립 서점의 북클럽 회원 모집",
    "주말 원데이 베이킹 클래스 홍보",
    "새로 문을 연 핸드드립 카페 소개",
  ],
  비즈니스: [
    "2분기 고객지원팀 성과 리뷰",
    "신규 물류센터 구축 1년 차 점검",
    "영업팀 상반기 실적과 하반기 목표",
  ],
};

const CARD_COUNTS = [5, 7, 10, 12, 15];

/** "Create from template" screen: the chosen template rides inside the prompt box as an attachment. */
export default function TemplateComposer({ template }: { template: Template }) {
  const [attached, setAttached] = useState(true);
  const [text, setText] = useState("");
  const [format, setFormat] = useState("프레젠테이션");
  const [cards, setCards] = useState(template.slides.length);
  const [language, setLanguage] = useState<string>(LANGUAGES[0]);
  const router = useRouter();
  const textRef = useRef<HTMLTextAreaElement>(null);

  const canSend = text.trim().length > 0;
  const examples = EXAMPLES[template.category];

  const applyExample = (e: string) => {
    setText(e);
    textRef.current?.focus();
  };

  return (
    <div className="mx-auto flex max-w-[1080px] flex-col items-center px-7 pb-20 pt-6">
      {/* top row */}
      <div className="flex w-full items-center">
        <Link
          href={`/templates/${template.slug}`}
          className="flex items-center gap-2 rounded-full px-3 py-2 text-[15px] text-[#4b5163] transition hover:bg-[#eef1f6] hover:text-[#1b2240]"
        >
          <ArrowLeftIcon size={18} />
          뒤로
        </Link>
      </div>

      {/* heading */}
      <div className="mt-8 flex items-center gap-2 rounded-full bg-[#eef3fd] px-4 py-1.5 text-[14px] font-medium text-[#3a5bc7]">
        <SparkleIcon size={16} />
        템플릿으로 만들기
      </div>
      <h1 className="mt-4 text-center text-[38px] font-bold tracking-[-0.02em] text-[#1b2240]">
        무엇을 만들어 볼까요?
      </h1>
      <p className="mt-2 text-center text-[17px] text-[#6b7183]">
        {attached
          ? "선택한 템플릿의 구성과 디자인을 그대로 살려, 주제만 바꿔 새로 만들어 드립니다."
          : "주제를 입력하면 AI가 처음부터 새로 만들어 드립니다."}
      </p>

      {/* settings */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
        <div className="flex rounded-full border border-[#e4e7ee] bg-white p-1">
          {FORMATS.map(({ label, Icon }) => {
            const active = format === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setFormat(label)}
                aria-pressed={active}
                className={`flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition ${
                  active ? "bg-[#eef3fd] text-[#1d3f8f]" : "text-[#4b5163] hover:bg-[#f4f6fa]"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            );
          })}
        </div>
        <SelectPill icon={<LayersIcon size={18} />} label="카드 수">
          <select
            value={cards}
            onChange={(e) => setCards(Number(e.target.value))}
            className="cursor-pointer appearance-none bg-transparent pr-5 font-medium text-[#1b2240] outline-none"
          >
            {[...new Set([...CARD_COUNTS, template.slides.length])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n}장
                </option>
              ))}
          </select>
        </SelectPill>
        <SelectPill icon={<GlobeIcon size={18} />} label="언어">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="cursor-pointer appearance-none bg-transparent pr-5 font-medium text-[#1b2240] outline-none"
          >
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </SelectPill>
      </div>

      {/* prompt box */}
      <div className="relative mt-6 w-full max-w-[880px]">
        <div
          aria-hidden="true"
          className="absolute -inset-[6px] rounded-[32px] bg-linear-to-r from-[#d6e1fb] via-[#ebe3fb] to-[#fbdbe8] opacity-80 blur-[10px]"
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSend) return;
            const params = new URLSearchParams({ q: text.trim(), format, cards: String(cards), lang: language });
            if (attached) params.set("template", template.slug);
            router.push(`/chat?${params}`);
          }}
          className="relative flex flex-col rounded-[26px] border border-[#cdd8f2] bg-white px-6 pb-4 pt-5 focus-within:border-[#a9bdf0]"
        >
          {attached ? (
            <TemplateChip template={template} onRemove={() => setAttached(false)} />
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-[#d5dbe7] px-4 py-3 text-[15px] text-[#6b7183]">
              <PaletteIcon size={20} />
              템플릿 없이 만듭니다.
              <button
                type="button"
                onClick={() => setAttached(true)}
                className="ml-auto rounded-full px-3 py-1 font-medium text-[#3a5bc7] hover:bg-[#eef3fd]"
              >
                &ldquo;{template.title}&rdquo; 다시 사용
              </button>
              <Link href="/templates" className="rounded-full px-3 py-1 font-medium text-[#3a5bc7] hover:bg-[#eef3fd]">
                다른 템플릿
              </Link>
            </div>
          )}

          <textarea
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              attached
                ? `어떤 주제로 바꿀까요? 예: ${examples[0]}`
                : "만들고 싶은 내용을 설명해 주세요."
            }
            rows={3}
            className="mt-4 w-full resize-none bg-transparent text-[18px] leading-[1.6] text-[#1b2240] outline-none placeholder:text-[#9aa0ae]"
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
                  canSend ? "bg-[#1b2240] text-white hover:bg-[#2b3460]" : "bg-[#e6e8ed] text-[#8a90a2]"
                }`}
              >
                <ArrowUpIcon size={22} strokeWidth={2} />
              </button>
            </div>
          </div>
        </form>
      </div>


      {/* example prompts */}
      <div className="mt-10 w-full max-w-[880px]">
        <p className="text-[15px] font-semibold text-[#4b5163]">이런 주제는 어떠세요?</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {examples.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => applyExample(e)}
              className="flex items-start gap-2.5 rounded-2xl border border-[#e4e7ee] bg-white p-4 text-left text-[15px] leading-relaxed text-[#1b2240] transition hover:border-[#c6d3f0] hover:bg-[#f7f9fd]"
            >
              <span className="mt-0.5 text-[#7c3aed]">
                <SparkleIcon size={16} />
              </span>
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* template structure */}
      {attached && (
        <div className="mt-10 w-full max-w-[880px]">
          <div className="flex items-baseline justify-between">
            <p className="text-[15px] font-semibold text-[#4b5163]">템플릿 구성 · {template.slides.length}장</p>
            <Link href={`/templates/${template.slug}`} className="text-[14px] text-[#3a5bc7] hover:underline">
              전체 미리보기
            </Link>
          </div>
          <ol className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {template.slides.map((s, i) => (
              <li key={i}>
                <div className="overflow-hidden rounded-md ring-1 ring-[#e1e4eb]">
                  <SlideView slide={s} theme={template.theme} />
                </div>
                <p className="mt-1 text-center text-[12px] text-[#8a90a2]">{i + 1}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function TemplateChip({ template, onRemove }: { template: Template; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-4 self-start rounded-2xl border border-[#e4e7ee] bg-[#f7f8fb] p-2 pr-3">
      <div className="w-[150px] shrink-0 overflow-hidden rounded-lg ring-1 ring-[#e1e4eb]">
        <SlideView slide={template.slides[0]} theme={template.theme} eager />
      </div>
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-[#3a5bc7]">템플릿</p>
        <p className="max-w-[360px] truncate text-[16px] font-semibold text-[#1b2240]">{template.title}</p>
        <p className="text-[13.5px] text-[#8a90a2]">
          {template.category} · 슬라이드 {template.slides.length}장
        </p>
        <Link href="/templates" className="mt-1 inline-block text-[13.5px] text-[#3a5bc7] hover:underline">
          변경
        </Link>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label="템플릿 제거"
        className="ml-2 grid size-8 shrink-0 place-items-center self-start rounded-full text-[#6b7183] transition hover:bg-[#e8ebf1] hover:text-[#1b2240]"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

function SelectPill({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="relative flex h-12 items-center gap-2 rounded-full border border-[#e4e7ee] bg-white pl-4 pr-3 text-[15px] text-[#6b7183]">
      {icon}
      <span>{label}</span>
      {children}
      <ChevronDownIcon size={16} className="pointer-events-none absolute right-3 text-[#6b7183]" />
    </label>
  );
}
