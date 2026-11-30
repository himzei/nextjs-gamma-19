"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Template } from "@/lib/templates/types";
import { SearchIcon } from "../icons";
import SlideView from "../slides/SlideView";

/** Search + category filter + card grid. Filtering is local: the template list is small and static. */
export default function TemplatesBrowser({
  templates,
  categories,
}: {
  templates: Template[];
  categories: readonly string[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("전체");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter(
      (t) =>
        (category === "전체" || t.category === category) &&
        (!q || [t.title, t.description, ...t.tags].some((s) => s.toLowerCase().includes(q))),
    );
  }, [templates, query, category]);

  return (
    <>
      <div className="relative">
        <SearchIcon
          size={20}
          className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#8a90a2]"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="템플릿 검색 (예: 보고서, 수업, 소개)"
          className="h-14 w-full rounded-2xl border border-[#dfe3eb] bg-white pl-13 pr-5 text-[17px] text-[#1b2240] outline-none transition placeholder:text-[#9aa0ae] focus:border-[#a9bdf0] focus:shadow-[0_0_0_4px_rgba(120,150,240,0.15)]"
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="카테고리">
        {categories.map((c) => {
          const active = c === category;
          return (
            <button
              key={c}
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(c)}
              className={`rounded-full border px-4 py-1.5 text-[15px] transition ${
                active
                  ? "border-[#1b2240] bg-[#1b2240] text-white"
                  : "border-[#e1e4eb] bg-white text-[#1b2240] hover:bg-[#f2f4f8]"
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      <h2 className="mb-4 mt-8 text-[19px] font-semibold text-[#1b2240]">
        {category === "전체" ? "모든 템플릿" : `${category} 템플릿`}
        <span className="ml-2 text-[15px] font-normal text-[#8a90a2]">{visible.length}개</span>
      </h2>

      {visible.length === 0 ? (
        <div className="mt-12 text-center">
          <p className="text-[18px] font-semibold text-[#1b2240]">찾는 템플릿이 없습니다</p>
          <p className="mt-2 text-[15px] text-[#6b7183]">다른 검색어나 카테고리를 선택해 보세요.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map((t, i) => (
            <li key={t.slug}>
              <TemplateCard template={t} eager={i < 2} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TemplateCard({ template: t, eager }: { template: Template; eager: boolean }) {
  return (
    <div className="group">
      <div className="relative overflow-hidden rounded-xl border border-[#e4e7ee] shadow-[0_1px_2px_rgba(20,30,60,0.06)] transition group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_rgba(20,30,60,0.14)]">
        <SlideView slide={t.slides[0]} theme={t.theme} eager={eager} />
        <Link
          href={`/templates/${t.slug}`}
          aria-label={`${t.title} 미리보기`}
          className="absolute inset-0 bg-[#0b1020]/0 transition group-hover:bg-[#0b1020]/35"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2.5 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
          <Link
            href={`/templates/${t.slug}`}
            tabIndex={-1}
            className="pointer-events-auto rounded-full bg-white px-5 py-2 text-[15px] font-semibold text-[#1b2240] shadow transition hover:bg-[#f2f4f8]"
          >
            미리보기
          </Link>
          <Link
            href={`/create/${t.slug}`}
            className="pointer-events-auto rounded-full bg-[#1b2240] px-5 py-2 text-[15px] font-semibold text-white shadow transition hover:bg-[#2b3460]"
          >
            사용하기
          </Link>
        </div>
      </div>
      <Link href={`/templates/${t.slug}`} className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold text-[#1b2240]">{t.title}</p>
          <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-[#6b7183]">{t.description}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#eef1f6] px-2.5 py-1 text-[12.5px] font-medium text-[#4b5163]">
          {t.category}
        </span>
      </Link>
      <p className="mt-2 text-[13px] text-[#8a90a2]">슬라이드 {t.slides.length}장</p>
    </div>
  );
}
