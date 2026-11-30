import type { NextRequest } from "next/server";
import { configuredSources, searchImages } from "@/lib/images";

/**
 * GET /api/images?q=nature&page=2&sources=pexels,pixabay
 * Proxies the image providers so API keys stay on the server.
 * `sources` lists the providers that still have more pages; unknown or unconfigured ones are ignored.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const query = (sp.get("q") ?? "").trim().slice(0, 100);
  const page = Math.min(Math.max(Number.parseInt(sp.get("page") ?? "1", 10) || 1, 1), 100);

  const configured = configuredSources();
  const requested = sp.get("sources")?.split(",") ?? configured;
  const sources = configured.filter((s) => requested.includes(s));

  if (sources.length === 0) {
    return Response.json({ error: "사용 가능한 이미지 API 키가 없습니다." }, { status: 400 });
  }

  try {
    return Response.json(await searchImages(query, page, sources));
  } catch {
    return Response.json({ error: "이미지를 불러오지 못했습니다." }, { status: 502 });
  }
}
