// Server-only: YouTube Data API v3 search for copyright-free background music.
// The API returns metadata only (no audio); the dialog previews tracks with the official
// embed player and the user adds the file they download themselves.

export type YtTrack = {
  id: string;
  title: string;
  channel: string;
  thumb: string;
  /** seconds */
  duration: number;
  /** YouTube's own license field: "creativeCommon" (CC BY) or "youtube" (standard). */
  license: "creativeCommon" | "youtube";
  url: string;
};

export const MOODS = {
  calm: { label: "잔잔한", query: "calm ambient background music no copyright" },
  corporate: { label: "발표·기업", query: "corporate presentation background music no copyright" },
  bright: { label: "밝은", query: "upbeat happy background music no copyright" },
  tech: { label: "테크", query: "technology electronic background music no copyright" },
  emotional: { label: "감성", query: "emotional piano background music no copyright" },
} as const;
export type Mood = keyof typeof MOODS;

/** Keys to try in order: the YouTube key, then the other Google key (same Cloud project, maybe). */
const keys = () => [...new Set([process.env.YOUTUBE_API_KEY, process.env.GOOGLE_TTS_API_KEY].map((k) => k?.trim()).filter((k): k is string => Boolean(k)))];
export const hasYoutubeKey = () => keys().length > 0;

export class YoutubeError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const cache = new Map<string, { at: number; items: YtTrack[] }>();

/** "PT3M12S" → 192 */
function isoSeconds(d: string) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

function explain(status: number, reason: string, key: string, detail: string) {
  if (reason === "quotaExceeded") return "오늘 YouTube API 할당량을 모두 썼어요. 내일 다시 시도해 주세요.";
  if (detail === "SERVICE_DISABLED") return "키가 속한 Google Cloud 프로젝트에서 YouTube Data API v3가 사용 설정되어 있지 않아요. 그 프로젝트에서 API를 사용 설정해 주세요.";
  if (detail === "API_KEY_SERVICE_BLOCKED") return "키의 API 제한에 YouTube Data API v3가 빠져 있어요. 사용자 인증 정보 › 키 › API 제한에 추가해 주세요.";
  if (detail === "ACCESS_DENIED")
    return "YouTube Data API는 켜져 있지만 이 Google 계정·프로젝트에는 YouTube 사용 권한이 없어요. 학교·회사(Google Workspace) 계정이나 조직 정책으로 YouTube가 막힌 경우에 생겨요. 개인 Gmail 계정으로 만든 프로젝트에서 키를 만들어 넣어 주세요.";
  if (status === 401 && key.startsWith("AQ."))
    return "YOUTUBE_API_KEY가 서비스 계정에 연결된 키(AQ.로 시작)라서 YouTube Data API가 받지 않아요. Google Cloud 콘솔 › 사용자 인증 정보 › API 키 만들기에서 서비스 계정에 연결하지 않은 일반 키(AIza로 시작)를 만들어 넣어 주세요.";
  if (status === 401) return "YouTube Data API가 이 키를 받지 않아요. AIza로 시작하는 일반 API 키를 YOUTUBE_API_KEY에 넣어 주세요.";
  if (status === 403)
    return "이 키로 YouTube Data API를 쓸 수 없어요. YouTube Data API v3를 사용 설정한 프로젝트의 키를 YOUTUBE_API_KEY에 넣거나, 키의 API 제한에 YouTube Data API v3를 추가해 주세요.";
  if (status === 400) return "YouTube API 키가 올바르지 않습니다.";
  return `YouTube 검색에 실패했습니다. (HTTP ${status})`;
}

async function call<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  const list = keys();
  if (!list.length) throw new YoutubeError("YOUTUBE_API_KEY가 설정되지 않았습니다.", 500);
  let first: YoutubeError | null = null;
  for (const k of list) {
    let res: Response;
    try {
      res = await fetch(`https://www.googleapis.com/youtube/v3/${endpoint}?${new URLSearchParams(params)}`, {
        headers: { "X-Goog-Api-Key": k },
        signal: AbortSignal.timeout(15_000),
        cache: "no-store",
      });
    } catch {
      throw new YoutubeError("YouTube에 연결하지 못했습니다.", 504);
    }
    if (res.ok) return res.json() as Promise<T>;
    const info = (await res.json().catch(() => null)) as { error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] } } | null;
    const reason = info?.error?.errors?.[0]?.reason ?? "";
    const detail = info?.error?.details?.find((d) => d.reason)?.reason ?? "";
    const err = new YoutubeError(explain(res.status, reason, k, detail), [400, 401, 403].includes(res.status) ? 403 : 502);
    // report the problem with the YouTube key itself, not the fallback's
    first ??= err;
    // only a rejected key is worth retrying with the next one
    if (![400, 401, 403].includes(res.status) || reason === "quotaExceeded") throw err;
  }
  throw first!;
}

/** Search embeddable music videos; `ccOnly` keeps Creative Commons (CC BY) videos only. */
export async function searchMusic(opts: { mood: Mood; query?: string; ccOnly: boolean }): Promise<YtTrack[]> {
  const q = opts.query?.trim() ? `${opts.query.trim()} background music no copyright` : MOODS[opts.mood].query;
  const cacheKey = JSON.stringify([q, opts.ccOnly]);
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.items;

  const search = await call<{ items: { id: { videoId: string }; snippet: { title: string; channelTitle: string; thumbnails: Record<string, { url: string }> } }[] }>(
    "search",
    {
      part: "snippet",
      type: "video",
      videoCategoryId: "10",
      videoEmbeddable: "true",
      safeSearch: "strict",
      maxResults: "15",
      q: q.slice(0, 120),
      ...(opts.ccOnly ? { videoLicense: "creativeCommon" } : {}),
    },
  );
  const ids = search.items.map((i) => i.id.videoId).filter(Boolean);
  if (!ids.length) return [];
  const details = await call<{ items: { id: string; contentDetails: { duration: string }; status: { license: "creativeCommon" | "youtube" } }[] }>("videos", {
    part: "contentDetails,status",
    id: ids.join(","),
  });
  const byId = new Map(details.items.map((d) => [d.id, d]));
  const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

  const items: YtTrack[] = search.items
    .map((i) => {
      const d = byId.get(i.id.videoId);
      const t = i.snippet.thumbnails;
      return {
        id: i.id.videoId,
        title: decode(i.snippet.title),
        channel: decode(i.snippet.channelTitle),
        thumb: (t.medium ?? t.default ?? Object.values(t)[0])?.url ?? "",
        duration: d ? isoSeconds(d.contentDetails.duration) : 0,
        license: d?.status.license ?? "youtube",
        url: `https://www.youtube.com/watch?v=${i.id.videoId}`,
      };
    })
    // background music: skip shorts and multi-hour mixes
    .filter((t) => t.duration === 0 || (t.duration >= 45 && t.duration <= 20 * 60));
  cache.set(cacheKey, { at: Date.now(), items });
  return items;
}
