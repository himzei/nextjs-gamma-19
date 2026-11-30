// Server-only: reads PIXABAY_API_KEY. Never import this from a "use client" file.
import { cacheLife } from "next/cache";
import { HANGUL, PER_SOURCE, type Photo, type SourcePage } from "./images-types";

const API = "https://pixabay.com/api/";

type Hit = {
  id: number;
  pageURL: string;
  tags: string;
  webformatURL: string;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  user_id: number;
};

type RawResponse = {
  total: number;
  /** Results reachable through the API (Pixabay caps this at 500). */
  totalHits: number;
  hits: Hit[];
};

export function hasPixabayKey() {
  return Boolean(process.env.PIXABAY_API_KEY);
}

function toPhoto(h: Hit): Photo {
  return {
    id: `pixabay-${h.id}`,
    source: "pixabay",
    width: h.imageWidth,
    height: h.imageHeight,
    url: h.pageURL,
    alt: h.tags,
    avgColor: "#e5e7eb",
    photographer: h.user,
    photographerUrl: `https://pixabay.com/users/${encodeURIComponent(h.user)}-${h.user_id}/`,
    // webformatURL is ≤640px wide; largeImageURL is ≤1280px and the largest a standard key may use
    src: { grid: h.webformatURL, preview: h.largeImageURL, full: h.largeImageURL },
  };
}

/**
 * Editor's-choice popular photos when `query` is empty, otherwise a search.
 * Pixabay asks clients to cache responses; cached per (query, page) for an hour.
 * Throws on a missing key, an out-of-range page, or a failed request; errors are not cached.
 */
export async function getPixabayPhotos(query: string, page: number): Promise<SourcePage> {
  "use cache";
  cacheLife("hours");

  const key = process.env.PIXABAY_API_KEY;
  if (!key) throw new Error("PIXABAY_API_KEY is not set");

  const params = new URLSearchParams({
    key,
    image_type: "photo",
    safesearch: "true",
    per_page: String(PER_SOURCE),
    page: String(page),
  });
  if (query) {
    params.set("q", query);
    if (HANGUL.test(query)) params.set("lang", "ko");
  } else {
    params.set("editors_choice", "true");
    params.set("order", "popular");
  }

  const res = await fetch(`${API}?${params}`);
  if (!res.ok) throw new Error(`Pixabay API responded ${res.status}`);

  const data = (await res.json()) as RawResponse;
  return {
    photos: data.hits.map(toPhoto),
    totalResults: data.total,
    hasMore: page * PER_SOURCE < data.totalHits,
  };
}
