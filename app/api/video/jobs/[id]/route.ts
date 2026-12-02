import type { NextRequest } from "next/server";
import { renderState } from "@/lib/video-jobs";

/** GET /api/video/jobs/<id> — render progress of a job. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/video/jobs/[id]">) {
  const { id } = await ctx.params;
  return Response.json(renderState(id), { headers: { "Cache-Control": "no-store" } });
}
