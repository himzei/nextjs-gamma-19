/** Presentation templates: a theme plus an ordered list of typed slides. */

export type Theme = {
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  /** Text color on top of `accent`. */
  accentFg: string;
  /** Card / panel background. */
  surface: string;
  line: string;
  heading: "sans" | "serif" | "hand" | "display";
  /** Marker color for **highlighted** title text. Without it, highlights use `accent`. */
  highlight?: string;
};

export type Img = {
  src: string;
  alt: string;
  /** Photographer name, or "AI 생성" for generated pictures. */
  credit: string;
  /** Where the picture came from (absent = Pexels, as the generated decks use). */
  source?: "pexels" | "pixabay" | "ai";
  /** Photo page on the provider site. */
  link?: string;
  /** Prompt a generated picture was made from. */
  prompt?: string;
};

type Item = { title: string; body?: string };

/** A Tiptap (ProseMirror) JSON node: rich text written in the slide editor. */
export type RichDoc = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichDoc[];
};

/**
 * User edits to one text block of a slide, keyed by its path in the slide data
 * (e.g. "title", "items.0.body"). Lengths are in cqw so they scale with the slide.
 */
export type TextEdit = {
  /** Rich text replacing the plain field (the field still holds the plain text). */
  doc?: RichDoc;
  /** Offset from the layout position. */
  dx?: number;
  dy?: number;
  /** Fixed box width. */
  width?: number;
  color?: string;
  fontFamily?: string;
  /** cqw */
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: "left" | "center" | "right";
  hidden?: boolean;
};

export type SlideEdits = Record<string, TextEdit>;

export type Slide = (
  | {
      type: "cover";
      /** split: text | photo · image: photo behind text · box: photo with a solid title box */
      variant: "split" | "image" | "box";
      eyebrow?: string;
      /** Supports **highlight** markup. */
      title: string;
      subtitle?: string;
      meta?: string;
      image: Img;
    }
  | { type: "bullets"; title: string; intro?: string; items: Item[]; image?: Img }
  | { type: "cards"; title: string; intro?: string; cards: Required<Item>[] }
  | {
      type: "stats";
      title: string;
      intro?: string;
      stats: { value: string; label: string; delta?: string }[];
    }
  | {
      type: "chart";
      title: string;
      intro?: string;
      bars: { label: string; value: number; highlight?: boolean }[];
      /** Axis floor, for values that sit in a narrow band (e.g. 90–100%). */
      min?: number;
      /** Suffix for value labels, e.g. "%". (Data must stay serializable — no functions.) */
      unit?: string;
      note?: { value: string; body: string };
    }
  | {
      type: "table";
      title: string;
      intro?: string;
      columns: string[];
      rows: string[][];
      /** Index of a column to emphasise. */
      highlightCol?: number;
      /** Render the last row as a totals row. */
      totalRow?: boolean;
    }
  | { type: "timeline"; title: string; intro?: string; steps: { label: string; title: string; body: string }[] }
  | { type: "quote"; quote: string; author: string; role?: string; image?: Img }
  | { type: "closing"; title: string; subtitle?: string; items?: string[]; contact?: string[] }
) & { edits?: SlideEdits };

export type Template = {
  slug: string;
  title: string;
  description: string;
  category: "비즈니스" | "교육" | "연구" | "마케팅";
  tags: string[];
  theme: Theme;
  slides: Slide[];
};
