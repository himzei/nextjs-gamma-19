import { connection } from "next/server";
import { hasExaoneKey } from "@/lib/exaone";
import { defaultVoice, hasTtsKey } from "@/lib/tts";
import { musicTracks } from "@/lib/video-jobs";
import { VOICES } from "@/lib/video-types";
import { hasYoutubeKey } from "@/lib/youtube";

/** GET /api/video/config — what the video dialog can offer (never the keys themselves). */
export async function GET() {
  await connection();
  return Response.json({
    tts: hasTtsKey(),
    voice: defaultVoice(),
    voices: VOICES,
    music: await musicTracks(),
    script: hasExaoneKey(),
    youtube: hasYoutubeKey(),
  });
}
