/** Shared (client + server) types for turning an outline into a templated slide deck. */

import type { Outline } from "./outline-types";
import type { SetupRequest } from "./setup-types";
import type { Slide, Theme } from "./templates/types";

/** Layouts a generated slide can use. Charts need real numbers, so they are planned as stats. */
export type Layout = Exclude<Slide["type"], "chart">;

export type DeckRequest = {
  setup: SetupRequest;
  docType: string;
  answers: { q: string; a: string }[];
  outline: Outline;
  /** Rewrite one existing slide instead of the whole deck. */
  revise?: { index: number; instruction: string; current: Slide };
};

/** NDJSON events from /api/deck. */
export type DeckEvent =
  | { type: "start"; template: { slug: string; title: string }; theme: Theme; layouts: Layout[] }
  | { type: "thinking" }
  /** The slide at `index` is being written; `ratio` is a rough 0–1 estimate of how far. */
  | { type: "progress"; index: number; ratio: number }
  | { type: "slide"; index: number; slide: Slide }
  | { type: "done" }
  | { type: "error"; message: string };

export const LAYOUT_LABEL: Record<Layout, string> = {
  cover: "표지",
  bullets: "핵심 요점",
  cards: "카드 비교",
  stats: "핵심 수치",
  table: "표",
  timeline: "일정",
  quote: "핵심 메시지",
  closing: "마무리",
};

/** Heading of a slide for placeholders and menus. */
export function slideTitle(s: Slide): string {
  return s.type === "quote" ? s.quote : s.title.replace(/\*\*/g, "");
}
