/** Shared (client + server) types and parser for the streamed outline. */

import type { SetupRequest } from "./setup-types";

export type OutlineCard = { title: string; bullets: string[] };
/** `note`: one sentence from the model on how the outline is structured. */
export type Outline = { title: string; cards: OutlineCard[]; note?: string };

export type OutlineRequest = {
  setup: SetupRequest;
  docType: string;
  /** The questionnaire, flattened to question → chosen answer. */
  answers: { q: string; a: string }[];
  /** Revision: the current outline as text plus what to change. */
  previous?: string;
  feedback?: string;
};

/** NDJSON events sent from /api/outline to the browser. */
export type OutlineEvent =
  | { type: "thinking" }
  | { type: "text"; delta: string }
  | { type: "done" }
  | { type: "error"; message: string };

export const DEFAULT_CARDS = 7;
export const clampCards = (n?: number) => Math.min(Math.max(n ?? DEFAULT_CARDS, 3), 15);

/**
 * The model writes a tiny markdown dialect, which can be parsed while it is still streaming:
 *   # 전체 제목
 *   ## 카드 제목
 *   - 요점
 */
export function parseOutline(text: string): Outline {
  const outline: Outline = { title: "", cards: [] };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("> ")) {
      outline.note = line.slice(2).trim();
    } else if (line.startsWith("## ")) {
      outline.cards.push({ title: line.slice(3).replace(/^\d+[.)]\s*/, "").trim(), bullets: [] });
    } else if (line.startsWith("# ")) {
      outline.title = line.slice(2).trim();
    } else if (/^[-*•]\s+/.test(line) && outline.cards.length) {
      outline.cards[outline.cards.length - 1].bullets.push(line.replace(/^[-*•]\s+/, ""));
    }
  }
  return outline;
}

export function outlineToText(o: Outline): string {
  return [`# ${o.title}`, ...o.cards.flatMap((c) => [`## ${c.title}`, ...c.bullets.map((b) => `- ${b}`)]), ...(o.note ? [`> ${o.note}`] : [])].join("\n");
}
