// Server-only: reads PEXELS_API_KEY. Never import this from a "use client" file.
import { cacheLife } from "next/cache";
import { HANGUL, PER_SOURCE, type Photo, type SourcePage } from "./images-types";

const API = "https://api.pexels.com/v1";

type RawPhoto = {
  id: number;
  width: number;
  height: number;
  url: string;
  alt: string | null;
  avg_color: string | null;
  photographer: string;
  photographer_url: string;
  src: { original: string; large2x: string; large: string };
};

type RawResponse = {
  page: number;
  photos: RawPhoto[];
  total_results?: number;
  next_page?: string;
};

export function hasPexelsKey() {
  return Boolean(process.env.PEXELS_API_KEY);
}

function toPhoto(p: RawPhoto): Photo {
  return {
    id: `pexels-${p.id}`,
    source: "pexels",
    width: p.width,
    height: p.height,
    url: p.url,
    alt: p.alt ?? "",
    avgColor: p.avg_color ?? "#e5e7eb",
    photographer: p.photographer,
    photographerUrl: p.photographer_url,
    src: { grid: p.src.large, preview: p.src.large2x, full: p.src.original },
  };
}

/**
 * Curated photos when `query` is empty, otherwise a search.
 * Cached per (query, page) for an hour to stay well inside the 200 req/hour limit.
 * Throws on a missing key or a failed request; errors are not cached.
 */
export async function getPexelsPhotos(query: string, page: number): Promise<SourcePage> {
  "use cache";
  cacheLife("hours");

  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new Error("PEXELS_API_KEY is not set");

  const params = new URLSearchParams({ per_page: String(PER_SOURCE), page: String(page) });
  let endpoint = "curated";
  if (query) {
    endpoint = "search";
    params.set("query", query);
    if (HANGUL.test(query)) params.set("locale", "ko-KR");
  }

  const res = await fetch(`${API}/${endpoint}?${params}`, {
    headers: { Authorization: key },
  });
  if (!res.ok) throw new Error(`Pexels API responded ${res.status}`);

  const data = (await res.json()) as RawResponse;
  return {
    photos: data.photos.map(toPhoto),
    totalResults: data.total_results ?? 0,
    hasMore: Boolean(data.next_page),
  };
}
