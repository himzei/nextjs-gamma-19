import { fade } from "@remotion/transitions/fade";
import { slide as slidePresentation } from "@remotion/transitions/slide";
import { linearTiming, springTiming, TransitionSeries, type TransitionPresentation } from "@remotion/transitions";
import type { CSSProperties } from "react";
import { AbsoluteFill, Html5Audio, Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { TRANSITION_SEC, type Layer, type Motion, type Transition, type VideoProps } from "../lib/video-types";

/*
 * The slide video. Each slide arrives as captured layers (background, frame, photo, text
 * blocks) so they can move separately: the photo slowly zooms, panels fade in and every
 * text block enters on its own beat, with a soft "pop" and narration on top.
 */

const pct = (l: Layer): CSSProperties => ({ position: "absolute", left: `${l.x}%`, top: `${l.y}%`, width: `${l.w}%`, height: `${l.h}%` });

/** Frame at which text block `i` starts entering. */
const textDelay = (i: number, motion: Motion) => (motion === "soft" ? 12 + i * 9 : 8 + i * 6);

function zoomPresentation(): TransitionPresentation<Record<string, unknown>> {
  return {
    component: ({ children, presentationDirection, presentationProgress }) => {
      const entering = presentationDirection === "entering";
      const p = presentationProgress;
      const scale = entering ? interpolate(p, [0, 1], [1.12, 1]) : interpolate(p, [0, 1], [1, 0.92]);
      const opacity = entering ? p : 1 - p;
      return <AbsoluteFill style={{ transform: `scale(${scale})`, opacity }}>{children}</AbsoluteFill>;
    },
    props: {},
  };
}

function presentation(t: Transition): TransitionPresentation<Record<string, unknown>> {
  if (t === "slide") return slidePresentation({ direction: "from-right" }) as TransitionPresentation<Record<string, unknown>>;
  if (t === "zoom") return zoomPresentation();
  return fade() as TransitionPresentation<Record<string, unknown>>;
}

function TextLayer({ layer, index, motion }: { layer: Layer; index: number; motion: Motion }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = spring({ frame: frame - textDelay(index, motion), fps, config: motion === "soft" ? { damping: 200 } : { damping: 14, stiffness: 140 } });
  const style: CSSProperties =
    motion === "soft"
      ? { opacity: t, transform: `translateY(${(1 - t) * 28}px)`, filter: `blur(${(1 - t) * 6}px)` }
      : { opacity: Math.min(1, t * 1.4), transform: `translateX(${(1 - t) * -90}px) scale(${0.92 + t * 0.08})`, transformOrigin: "left center" };
  return <Img src={layer.src} style={{ ...pct(layer), ...style }} />;
}

function PhotoLayer({ layer, motion, frames }: { layer: Layer; motion: Motion; frames: number }) {
  const frame = useCurrentFrame();
  const appear = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const scale = motion === "soft" ? interpolate(frame, [0, frames], [1.12, 1.0]) : interpolate(frame, [0, frames], [1.0, 1.16]);
  const drift = motion === "soft" ? 0 : interpolate(frame, [0, frames], [0, -2.5]);
  return (
    <div style={{ ...pct(layer), overflow: "hidden", opacity: appear }}>
      <Img src={layer.src} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale}) translateX(${drift}%)` }} />
    </div>
  );
}

function Scene({ s, motion, sfx, first }: { s: VideoProps["slides"][number]; motion: Motion; sfx?: VideoProps["sfx"]; first: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frames = Math.round(s.seconds * fps);
  const frameIn = interpolate(frame, [4, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Img src={s.base} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {s.image && <PhotoLayer layer={s.image} motion={motion} frames={frames} />}
      <Img src={s.frame} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: frameIn }} />
      {s.texts.map((t, i) => (
        <TextLayer key={i} layer={t} index={i} motion={motion} />
      ))}

      {s.narration && (
        <Sequence from={Math.round(0.5 * fps)} layout="none">
          <Html5Audio src={s.narration.src} />
        </Sequence>
      )}
      {sfx && !first && (
        // only mounted while it sounds, so overlapping slides don't pile up audio tags
        <Sequence durationInFrames={Math.round(0.8 * fps)} layout="none">
          <Html5Audio src={sfx.whoosh} volume={0.32} />
        </Sequence>
      )}
      {sfx &&
        s.texts.slice(0, 6).map((_, i) => (
          <Sequence key={i} from={textDelay(i, motion)} durationInFrames={Math.round(0.4 * fps)} layout="none">
            <Html5Audio src={sfx.pop} volume={0.16} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
}

export function DeckVideo({ slides, motion, transition, bgm, sfx }: VideoProps) {
  const { fps, durationInFrames } = useVideoConfig();
  const t = Math.round(TRANSITION_SEC * fps);
  const timing = transition === "slide" ? springTiming({ config: { damping: 200 }, durationInFrames: t }) : linearTiming({ durationInFrames: t });

  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <TransitionSeries>
        {slides.flatMap((s, i) => [
          <TransitionSeries.Sequence key={`s${i}`} durationInFrames={Math.round(s.seconds * fps)}>
            <Scene s={s} motion={motion} sfx={sfx} first={i === 0} />
          </TransitionSeries.Sequence>,
          ...(i < slides.length - 1 ? [<TransitionSeries.Transition key={`t${i}`} presentation={presentation(transition)} timing={timing} />] : []),
        ])}
      </TransitionSeries>
      {bgm && (
        <Html5Audio
          src={bgm.src}
          loop
          volume={(f) =>
            bgm.volume *
            interpolate(f, [0, fps * 1.5, durationInFrames - fps * 2, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
          }
        />
      )}
    </AbsoluteFill>
  );
}
