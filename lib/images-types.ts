/** Types and constants shared by the server (lib/*) and client (gallery) code. */

export type Source = "pexels" | "pixabay";
export type SourceFilter = Source | "all";

export const SOURCES: Record<
  Source,
  { label: string; site: string; license: string; licenseName: string; color: string; envKey: string }
> = {
  pexels: {
    label: "Pexels",
    site: "https://www.pexels.com",
    license: "https://www.pexels.com/license/",
    licenseName: "Pexels 무료 라이선스",
    color: "#05a081",
    envKey: "PEXELS_API_KEY",
  },
  pixabay: {
    label: "Pixabay",
    site: "https://pixabay.com",
    license: "https://pixabay.com/service/license-summary/",
    licenseName: "Pixabay 콘텐츠 라이선스",
    color: "#1f9d55",
    envKey: "PIXABAY_API_KEY",
  },
};

export const SOURCE_IDS = Object.keys(SOURCES) as Source[];

/** A photo from any provider, trimmed to what the UI needs. */
export type Photo = {
  /** Provider-prefixed, e.g. "pexels-123", so ids never collide across sources. */
  id: string;
  source: Source;
  /** Original dimensions (used for aspect ratio and the info panel). */
  width: number;
  height: number;
  /** Photo page on the provider's site. */
  url: string;
  alt: string;
  avgColor: string;
  photographer: string;
  photographerUrl: string;
  src: {
    /** ~600–940px, for the grid */
    grid: string;
    /** ~1280px+, for the preview modal */
    preview: string;
    /** Largest version the API allows us to link to */
    full: string;
  };
};

/** One page from a single provider. */
export type SourcePage = {
  photos: Photo[];
  totalResults: number;
  hasMore: boolean;
};

/** One merged page across providers, as returned by /api/images. */
export type PhotoPage = {
  photos: Photo[];
  page: number;
  totalResults: number;
  /** Sources that still have further pages. Empty → end of results. */
  more: Source[];
  /** Sources whose request failed for this page. */
  failed: Source[];
};

/** Photos requested from each source per page. */
export const PER_SOURCE = 24;

/** Category chips: Korean label → English query (both providers match English best). */
export const CATEGORIES = [
  { label: "추천", query: "" },
  { label: "자연", query: "nature" },
  { label: "비즈니스", query: "business" },
  { label: "기술", query: "technology" },
  { label: "여행", query: "travel" },
  { label: "음식", query: "food" },
  { label: "건축", query: "architecture" },
  { label: "추상", query: "abstract" },
  { label: "사람", query: "people" },
  { label: "동물", query: "animals" },
  { label: "배경", query: "background texture" },
] as const;

export function parseFilter(value: unknown): SourceFilter {
  return value === "pexels" || value === "pixabay" ? value : "all";
}

/** URL for the media page with the given query and source filter. */
export function mediaHref(query: string, filter: SourceFilter) {
  const sp = new URLSearchParams();
  if (query) sp.set("q", query);
  if (filter !== "all") sp.set("source", filter);
  const qs = sp.toString();
  return qs ? `/media/images?${qs}` : "/media/images";
}

export const HANGUL = /[가-힣]/;
