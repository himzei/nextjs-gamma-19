/**
 * Slide text editing model (shared by the renderer and the editor).
 *
 * Each editable text block of a slide is addressed by its path in the slide data
 * ("title", "items.0.body", "rows.1.2"). User edits live in `slide.edits[path]`;
 * the field itself always keeps the plain text, so the agent and the outline still read it.
 */
import type { RichDoc, Slide, SlideEdits, TextEdit } from "./templates/types";

/* ------------------------------------------------------------------ fields */

export function getField(slide: Slide, path: string): string | undefined {
  let cur: unknown = slide;
  for (const key of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function setField(slide: Slide, path: string, value: string): Slide {
  const next = structuredClone(slide);
  const keys = path.split(".");
  let cur = next as unknown as Record<string, unknown>;
  for (const key of keys.slice(0, -1)) {
    if (cur[key] == null || typeof cur[key] !== "object") return slide;
    cur = cur[key] as Record<string, unknown>;
  }
  cur[keys.at(-1)!] = value;
  return next;
}

/** Merge `patch` into the edit for `path`; `undefined` values clear a property. */
export function patchEdit(slide: Slide, path: string, patch: Partial<TextEdit>): Slide {
  const merged: Record<string, unknown> = { ...slide.edits?.[path], ...patch };
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  const edits: SlideEdits = { ...slide.edits };
  if (Object.keys(merged).length) edits[path] = merged as TextEdit;
  else delete edits[path];
  const next = { ...slide, edits } as Slide;
  if (!Object.keys(edits).length) delete next.edits;
  return next;
}

export function clearEdit(slide: Slide, path: string): Slide {
  if (!slide.edits?.[path]) return slide;
  const edits = { ...slide.edits };
  delete edits[path];
  const next = { ...slide, edits } as Slide;
  if (!Object.keys(edits).length) delete next.edits;
  return next;
}

/* ------------------------------------------------------------------ rich text */

const HL = "highlight";

/** Plain field text (with **highlight** markup, \n between lines) → Tiptap document. */
export function textToDoc(text: string): RichDoc {
  return {
    type: "doc",
    content: text.split("\n").map((line) => {
      const content: RichDoc[] = line
        .split(/(\*\*[^*]+\*\*)/)
        .filter(Boolean)
        .map((part) =>
          part.startsWith("**") && part.endsWith("**")
            ? { type: "text", text: part.slice(2, -2), marks: [{ type: HL }] }
            : { type: "text", text: part },
        );
      return content.length ? { type: "paragraph", content } : { type: "paragraph" };
    }),
  };
}

const isThemeHighlight = (m: { type: string; attrs?: Record<string, unknown> }) => m.type === HL && !m.attrs?.color;

/** Tiptap document → plain field text (theme highlights become **…**). */
export function docToPlain(doc: RichDoc): string {
  return (doc.content ?? [])
    .map((p) =>
      (p.content ?? [])
        .map((n) => {
          if (n.type === "hardBreak") return "\n";
          const t = n.text ?? "";
          return n.marks?.some(isThemeHighlight) ? `**${t}**` : t;
        })
        .join(""),
    )
    .join("\n")
    .replace(/\*\*\*\*/g, "");
}

/** True when the document has no formatting beyond theme highlights (so the plain field says it all). */
export function isPlainDoc(doc: RichDoc): boolean {
  const walk = (n: RichDoc): boolean =>
    (n.marks ?? []).every(isThemeHighlight) && (n.content ?? []).every(walk) && !Object.values(n.attrs ?? {}).some((v) => v != null && v !== "left");
  return walk(doc);
}

/* ------------------------------------------------------------------ choices */

/** Font choices; `value` is a CSS font-family (empty = the template's own font). */
export const FONTS: { label: string; value: string }[] = [
  { label: "템플릿 기본", value: "" },
  { label: "Noto Sans KR", value: "var(--font-noto-kr), sans-serif" },
  { label: "Noto Serif KR", value: "var(--font-noto-serif-kr), serif" },
  { label: "나눔명조", value: "var(--font-nanum-myeongjo), serif" },
  { label: "고운돋움", value: "var(--font-gowun-dodum), sans-serif" },
  { label: "도현", value: "var(--font-do-hyeon), sans-serif" },
  { label: "주아", value: "var(--font-jua), sans-serif" },
  { label: "검은고딕", value: "var(--font-black-han), sans-serif" },
  { label: "나눔손글씨 펜", value: "var(--font-nanum-pen), cursive" },
];

export const fontLabel = (value?: string | null) => FONTS.find((f) => f.value === (value ?? ""))?.label ?? "사용자 글꼴";

/** Sizes as pixels on a 1280px-wide slide (what people expect to read), stored as cqw. */
export const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56, 64, 72, 88, 104];
export const PX_PER_CQW = 12.8;
export const pxToCqw = (px: number) => Math.round((px / PX_PER_CQW) * 1000) / 1000;
export const cqwToPx = (cqw: number) => Math.round(cqw * PX_PER_CQW);

export const SWATCHES = [
  "#111827", "#4b5563", "#9ca3af", "#ffffff",
  "#dc2626", "#ea580c", "#f59e0b", "#facc15",
  "#16a34a", "#0d9488", "#2563eb", "#4f46e5",
  "#9333ea", "#db2777", "#7c2d12", "#1e3a8a",
];
