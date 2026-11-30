"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SOURCES, type Photo, type PhotoPage, type Source } from "@/lib/images-types";
import { ExternalLinkIcon } from "../icons";
import PhotoModal from "./PhotoModal";

/* ---------- responsive column count (viewport based) ---------- */

const BREAKPOINTS = [
  { query: "(min-width: 1800px)", cols: 5 },
  { query: "(min-width: 1400px)", cols: 4 },
  { query: "(min-width: 1100px)", cols: 3 },
];

function subscribe(onChange: () => void) {
  const mqs = BREAKPOINTS.map((b) => window.matchMedia(b.query));
  mqs.forEach((mq) => mq.addEventListener("change", onChange));
  return () => mqs.forEach((mq) => mq.removeEventListener("change", onChange));
}

function getColumnCount() {
  return BREAKPOINTS.find((b) => window.matchMedia(b.query).matches)?.cols ?? 2;
}

function useColumnCount() {
  return useSyncExternalStore(subscribe, getColumnCount, () => 4);
}

/** Greedy masonry: each photo goes to the currently shortest column, so appends never reshuffle. */
function toColumns(photos: Photo[], count: number) {
  const cols = Array.from({ length: count }, () => ({ height: 0, items: [] as Photo[] }));
  for (const photo of photos) {
    const shortest = cols.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.items.push(photo);
    shortest.height += photo.height / photo.width;
  }
  return cols.map((c) => c.items);
}

/* ---------- gallery ---------- */

type Props = { initial: PhotoPage; query: string };

export default function PhotoGallery({ initial, query }: Props) {
  const [photos, setPhotos] = useState(initial.photos);
  const [page, setPage] = useState(initial.page);
  // sources that still have further pages; each one pages independently
  const [more, setMore] = useState<Source[]>(initial.more);
  const hasMore = more.length > 0;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const columnCount = useColumnCount();
  const columns = useMemo(() => toColumns(photos, columnCount), [photos, columnCount]);

  const loadingRef = useRef(false);
  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return;
    loadingRef.current = true;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({ q: query, page: String(page + 1), sources: more.join(",") });
      const res = await fetch(`/api/images?${params}`);
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as PhotoPage;
      setPhotos((prev) => {
        // curated pages can overlap; drop duplicates so keys stay unique
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...next.photos.filter((p) => !seen.has(p.id))];
      });
      setPage(next.page);
      setMore(next.more);
    } catch {
      setError(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [hasMore, more, page, query]);

  // infinite scroll: load the next page when the sentinel nears the viewport
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || error) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, hasMore, error]);

  if (photos.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center text-center">
        <p className="text-[18px] font-semibold text-[#1b2240]">검색 결과가 없습니다</p>
        <p className="mt-2 text-[15px] text-[#6b7183]">다른 검색어나 영어 키워드로 다시 시도해 보세요.</p>
      </div>
    );
  }

  const selectedIndex = selected === null ? -1 : photos.findIndex((p) => p.id === selected);

  return (
    <>
      <div className="flex gap-4">
        {columns.map((col, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-4">
            {col.map((photo) => (
              <PhotoCard key={photo.id} photo={photo} onOpen={() => setSelected(photo.id)} />
            ))}
          </div>
        ))}
      </div>

      <div ref={sentinelRef} className="flex h-24 items-center justify-center">
        {loading && <Spinner />}
        {error && (
          <button
            onClick={() => void loadMore()}
            className="rounded-full border border-[#e1e4eb] bg-white px-5 py-2 text-[15px] text-[#1b2240] hover:bg-[#f2f4f8]"
          >
            불러오지 못했습니다 · 다시 시도
          </button>
        )}
        {!hasMore && !loading && (
          <p className="text-[14px] text-[#8a90a2]">마지막 이미지입니다</p>
        )}
      </div>

      {selectedIndex >= 0 && (
        <PhotoModal
          photo={photos[selectedIndex]}
          onClose={() => setSelected(null)}
          onPrev={selectedIndex > 0 ? () => setSelected(photos[selectedIndex - 1].id) : undefined}
          onNext={
            selectedIndex < photos.length - 1
              ? () => setSelected(photos[selectedIndex + 1].id)
              : undefined
          }
        />
      )}
    </>
  );
}

function PhotoCard({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  return (
    <figure className="group relative overflow-hidden rounded-xl" style={{ backgroundColor: photo.avgColor }}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${photo.alt || "이미지"} 크게 보기`}
        className="block w-full cursor-zoom-in"
      >
        <Image
          src={photo.src.grid}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          unoptimized
          className="h-auto w-full transition duration-300 group-hover:scale-[1.03]"
        />
      </button>

      {/* hover overlay */}
      <figcaption className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-linear-to-t from-black/55 via-transparent to-black/20 p-3 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
        <div className="flex items-start justify-between">
          <span className="rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur">
            {SOURCES[photo.source].label}
          </span>
          <a
            href={photo.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${SOURCES[photo.source].label}에서 보기`}
            className="pointer-events-auto grid size-9 place-items-center rounded-full bg-white/90 text-[#1b2240] hover:bg-white"
          >
            <ExternalLinkIcon size={17} />
          </a>
        </div>
        <a
          href={photo.photographerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto flex min-w-0 items-center gap-2 self-start text-[14px] font-medium text-white hover:underline"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/25 text-[12px] font-semibold backdrop-blur">
            {photo.photographer.charAt(0)}
          </span>
          <span className="truncate">{photo.photographer}</span>
        </a>
      </figcaption>
    </figure>
  );
}

function Spinner() {
  return (
    <span
      role="status"
      aria-label="불러오는 중"
      className="size-7 animate-spin rounded-full border-[3px] border-[#dfe3eb] border-t-[#1b2240]"
    />
  );
}
