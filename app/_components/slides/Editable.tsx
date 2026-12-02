"use client";

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import type { RichDoc, SlideEdits, Theme } from "@/lib/templates/types";

/*
 * Editable text blocks. SlideView (a shared component, also rendered on the server) wraps
 * every text in <E path="…">. E applies the user's edits for that path (rich text, offset,
 * width, font, color) and marks the element with data-edit so the editor can find it.
 */

const EditsCtx = createContext<{ edits?: SlideEdits; theme: Theme } | null>(null);

/** Set by the slide editor: which block is being typed into (hidden under the text editor). */
export const EditingCtx = createContext<string | null>(null);

export function EditScope({ edits, theme, children }: { edits?: SlideEdits; theme: Theme; children: ReactNode }) {
  return <EditsCtx.Provider value={{ edits, theme }}>{children}</EditsCtx.Provider>;
}

type Tag = "p" | "h1" | "h2" | "h3" | "span" | "td" | "th" | "blockquote" | "div";

export function E({
  path,
  as = "p",
  className,
  style,
  children,
}: {
  path?: string;
  as?: Tag;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const scope = useContext(EditsCtx);
  const editing = useContext(EditingCtx);
  const edit = path ? scope?.edits?.[path] : undefined;
  if (edit?.hidden) return null;

  const s: CSSProperties = { ...style };
  if (edit) {
    if (edit.color) s.color = edit.color;
    if (edit.fontFamily) s.fontFamily = edit.fontFamily;
    if (edit.fontSize) s.fontSize = `${edit.fontSize}cqw`;
    if (edit.bold !== undefined) s.fontWeight = edit.bold ? 700 : 400;
    if (edit.italic !== undefined) s.fontStyle = edit.italic ? "italic" : "normal";
    if (edit.underline !== undefined) s.textDecoration = edit.underline ? "underline" : "none";
    if (edit.align) s.textAlign = edit.align;
    if (edit.width) {
      s.width = `${edit.width}cqw`;
      s.maxWidth = "none";
      s.flexShrink = 0;
    }
    if (edit.dx || edit.dy) s.translate = `${edit.dx ?? 0}cqw ${edit.dy ?? 0}cqw`;
    if ((edit.width || edit.dx || edit.dy) && as === "span") s.display = "inline-block";
  }
  if (path && editing === path) s.visibility = "hidden";

  return createElement(
    as,
    { className, style: s, "data-edit": path },
    edit?.doc && scope ? <DocView doc={edit.doc} theme={scope.theme} /> : children,
  );
}

/* ------------------------------------------------------------------ rich text view */

/** Marker style for a theme highlight (same look as **text** in titles). */
export function highlightStyle(theme: Theme): CSSProperties {
  return theme.highlight
    ? { background: theme.highlight, color: "#111", padding: "0 0.18em", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }
    : { background: "transparent", color: theme.accent };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

function Marked({ node, theme }: { node: RichDoc; theme: Theme }) {
  let out: ReactNode = node.text ?? "";
  for (const [i, m] of (node.marks ?? []).entries()) {
    switch (m.type) {
      case "bold":
        out = <strong key={i}>{out}</strong>;
        break;
      case "italic":
        out = <em key={i}>{out}</em>;
        break;
      case "underline":
        out = <u key={i}>{out}</u>;
        break;
      case "strike":
        out = <s key={i}>{out}</s>;
        break;
      case "highlight": {
        const color = str(m.attrs?.color);
        out = (
          <mark key={i} style={color ? { background: color, color: "inherit", padding: "0 0.1em" } : highlightStyle(theme)}>
            {out}
          </mark>
        );
        break;
      }
      case "textStyle": {
        const a = m.attrs ?? {};
        out = (
          <span key={i} style={{ color: str(a.color), fontFamily: str(a.fontFamily), fontSize: str(a.fontSize) }}>
            {out}
          </span>
        );
        break;
      }
    }
  }
  return out;
}

/** Renders a Tiptap document inline (paragraphs become line breaks, so it fits any tag). */
export function DocView({ doc, theme }: { doc: RichDoc; theme: Theme }) {
  const paragraphs = doc.content ?? [];
  return paragraphs.map((p, pi) => (
    <span key={pi}>
      {pi > 0 && <br />}
      {(p.content ?? []).map((n, ni) => (n.type === "hardBreak" ? <br key={ni} /> : <Marked key={ni} node={n} theme={theme} />))}
    </span>
  ));
}
