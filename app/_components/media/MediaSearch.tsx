import Form from "next/form";
import Link from "next/link";
import { CATEGORIES, SOURCES, SOURCE_IDS, mediaHref, type SourceFilter } from "@/lib/images-types";
import { SearchIcon } from "../icons";

const FILTERS: { id: SourceFilter; label: string }[] = [
  { id: "all", label: "전체" },
  ...SOURCE_IDS.map((id) => ({ id, label: SOURCES[id].label })),
];

/** Search box, category chips and source filter. All of them only change the URL (?q=&source=). */
export default function MediaSearch({ query, filter }: { query: string; filter: SourceFilter }) {
  const isCategory = CATEGORIES.some((c) => c.query === query);

  return (
    <div>
      <Form action="/media/images" className="relative">
        <SearchIcon
          size={20}
          className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#8a90a2]"
        />
        <input
          // remount when the query changes so the box reflects the URL
          key={query}
          name="q"
          defaultValue={isCategory ? "" : query}
          placeholder="무료 이미지 검색 (예: 바다, 사무실, 커피)"
          autoComplete="off"
          className="h-14 w-full rounded-2xl border border-[#dfe3eb] bg-white pl-13 pr-28 text-[17px] text-[#1b2240] outline-none transition placeholder:text-[#9aa0ae] focus:border-[#a9bdf0] focus:shadow-[0_0_0_4px_rgba(120,150,240,0.15)]"
        />
        {/* keep the chosen source when searching */}
        {filter !== "all" && <input type="hidden" name="source" value={filter} />}
        <button
          type="submit"
          className="absolute right-2 top-1/2 h-10 -translate-y-1/2 rounded-xl bg-[#1b2240] px-5 text-[15px] font-semibold text-white transition hover:bg-[#2b3460]"
        >
          검색
        </button>
      </Form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="카테고리" className="flex flex-wrap gap-2">
          {CATEGORIES.map(({ label, query: q }) => {
            const active = q === query;
            return (
              <Link
                key={label}
                href={mediaHref(q, filter)}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-4 py-1.5 text-[15px] transition ${
                  active
                    ? "border-[#1b2240] bg-[#1b2240] text-white"
                    : "border-[#e1e4eb] bg-white text-[#1b2240] hover:bg-[#f2f4f8]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <nav aria-label="이미지 출처" className="flex rounded-full border border-[#e1e4eb] bg-white p-1">
          {FILTERS.map(({ id, label }) => {
            const active = id === filter;
            return (
              <Link
                key={id}
                href={mediaHref(query, id)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[14px] transition ${
                  active ? "bg-[#eef3fd] font-semibold text-[#1d3f8f]" : "text-[#4b5163] hover:text-[#1b2240]"
                }`}
              >
                {id !== "all" && (
                  <span className="size-2 rounded-full" style={{ backgroundColor: SOURCES[id].color }} />
                )}
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
