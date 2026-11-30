/** Template structure → slide layouts. Pure, so both the server and the browser use it. */
import type { Layout } from "./deck-types";
import type { Slide, Template } from "./templates/types";

export type PlannedSlide = {
  layout: Layout;
  /** The template slide this one is modelled on (variant, image use, table options). */
  sample: Slide;
  /** Whether the layout shows a photo, so the model must suggest a search term. */
  image: boolean;
};

export const asLayoutSample = (s: Slide): Slide =>
  s.type === "chart"
    ? {
        type: "stats",
        title: s.title,
        intro: s.intro,
        stats: s.bars.slice(0, 3).map((b) => ({ value: `${b.value}${s.unit ?? ""}`, label: b.label })),
      }
    : s;

export const hasImage = (s: Slide) => s.type === "cover" || ((s.type === "bullets" || s.type === "quote") && Boolean(s.image));

/**
 * Template structure → one layout per outline card: the template's cover first, its closing
 * last, and its middle slides repeated in order for everything in between.
 */
export function planLayouts(template: Template, count: number): PlannedSlide[] {
  const samples = template.slides.map(asLayoutSample);
  const cover = samples.find((s) => s.type === "cover") ?? samples[0];
  const closing = [...samples].reverse().find((s) => s.type === "closing") ?? samples[samples.length - 1];
  const middle = samples.filter((s) => s !== cover && s !== closing);
  const pool = middle.length ? middle : [closing];

  return Array.from({ length: count }, (_, i) => {
    const sample = i === 0 ? cover : i === count - 1 && count > 1 ? closing : pool[(i - 1) % pool.length];
    return { layout: sample.type as Layout, sample, image: hasImage(sample) };
  });
}

/** For rewriting one slide: keep the layout (and design choices) it already has. */
export function planFromSlide(s: Slide): PlannedSlide {
  const sample = asLayoutSample(s);
  return { layout: sample.type as Layout, sample, image: hasImage(sample) };
}
