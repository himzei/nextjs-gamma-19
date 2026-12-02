import type { NextRequest } from "next/server";
import { MOODS, searchMusic, YoutubeError, type Mood } from "@/lib/youtube";

/** GET /api/video/youtube?mood=calm&q=&cc=1 — copyright-free music candidates from YouTube (metadata only). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mood = (sp.get("mood") ?? "") in MOODS ? (sp.get("mood") as Mood) : "corporate";
  try {
    const items = await searchMusic({ mood, query: (sp.get("q") ?? "").slice(0, 80), ccOnly: sp.get("cc") === "1" });
    return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const status = e instanceof YoutubeError ? e.status : 502;
    return Response.json({ error: e instanceof YoutubeError ? e.message : "YouTube 검색에 실패했습니다." }, { status });
  }
}
