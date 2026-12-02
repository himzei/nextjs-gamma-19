import { connection } from "next/server";
import { hasPollinationsKey } from "@/lib/ai-image";
import { configuredSources } from "@/lib/images";

/** GET /api/media — which image sources the media panel can offer (never the keys themselves). */
export async function GET() {
  await connection();
  return Response.json({ sources: configuredSources(), aiKey: hasPollinationsKey() });
}
