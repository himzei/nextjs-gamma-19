// Server-only: merges results from every configured image provider.
import { getPexelsPhotos, hasPexelsKey } from "./pexels";
import { getPixabayPhotos, hasPixabayKey } from "./pixabay";
import { SOURCE_IDS, type Photo, type PhotoPage, type Source, type SourcePage } from "./images-types";

const providers: Record<Source, { configured: () => boolean; fetch: (q: string, page: number) => Promise<SourcePage> }> = {
  pexels: { configured: hasPexelsKey, fetch: getPexelsPhotos },
  pixabay: { configured: hasPixabayKey, fetch: getPixabayPhotos },
};

/** Sources whose API key is set. */
export function configuredSources(): Source[] {
  return SOURCE_IDS.filter((s) => providers[s].configured());
}

/** Round-robin merge so sources alternate: a1, b1, a2, b2, … */
function interleave(lists: Photo[][]): Photo[] {
  const out: Photo[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (i < list.length) out.push(list[i]);
  }
  return out;
}

/**
 * Fetch `page` from each of `sources` in parallel and merge.
 * A source that fails is reported in `failed` and dropped; throws only if every source fails.
 */
export async function searchImages(query: string, page: number, sources: Source[]): Promise<PhotoPage> {
  const settled = await Promise.allSettled(sources.map((s) => providers[s].fetch(query, page)));

  const ok: { source: Source; result: SourcePage }[] = [];
  const failed: Source[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") ok.push({ source: sources[i], result: r.value });
    else failed.push(sources[i]);
  });

  if (ok.length === 0) throw new Error(`All image sources failed: ${failed.join(", ")}`);

  return {
    photos: interleave(ok.map((o) => o.result.photos)),
    page,
    totalResults: ok.reduce((sum, o) => sum + o.result.totalResults, 0),
    more: ok.filter((o) => o.result.hasMore).map((o) => o.source),
    failed,
  };
}
