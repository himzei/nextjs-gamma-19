import { Composition } from "remotion";
import { FPS, VIDEO_H, VIDEO_W, videoFrames, type VideoProps } from "../lib/video-types";
import { DeckVideo } from "./DeckVideo";

const empty: VideoProps = { slides: [], motion: "soft", transition: "fade" };

export function Root() {
  return (
    <Composition
      id="DeckVideo"
      component={DeckVideo}
      width={VIDEO_W}
      height={VIDEO_H}
      fps={FPS}
      durationInFrames={FPS}
      defaultProps={empty}
      calculateMetadata={({ props }) => ({ durationInFrames: videoFrames(props) })}
    />
  );
}
