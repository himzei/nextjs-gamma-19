"use client";

import Highlight from "@tiptap/extension-highlight";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { docToPlain, textToDoc } from "@/lib/slide-edit";
import type { RichDoc, Theme } from "@/lib/templates/types";

/*
 * Tiptap editor laid exactly over a text block of the slide (the block itself is hidden
 * while typing). It copies the block's computed type styles, so text keeps its look.
 */

const COPY = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "lineHeight",
  "letterSpacing",
  "color",
  "textAlign",
  "textDecoration",
  "whiteSpace",
  "wordBreak",
] as const;

export default function TextEditor({
  frame,
  path,
  initial,
  theme,
  at,
  styleKey,
  onReady,
  onDone,
}: {
  frame: HTMLElement;
  path: string;
  /** Rich doc already stored, or the plain field text. */
  initial: RichDoc | string;
  theme: Theme;
  /** Screen point to put the caret at (0,0 = end of text). */
  at: { x: number; y: number };
  /** Changes when the block's own style edits change, to re-copy styles. */
  styleKey: string;
  onReady: (editor: Editor | null) => void;
  /** `escaped`: the user pressed Esc (otherwise the editor is closing because something else was picked). */
  onDone: (doc: RichDoc, plain: string, escaped: boolean) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        listKeymap: false,
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
        link: false,
        dropcursor: false,
        gapcursor: false,
        trailingNode: false,
      }),
      TextStyleKit.configure({ backgroundColor: false, lineHeight: false }),
      Highlight.configure({ multicolor: true }),
    ],
    content: typeof initial === "string" ? textToDoc(initial) : initial,
    editorProps: {
      attributes: { class: "slide-tt", "aria-label": "슬라이드 텍스트 편집", spellcheck: "false" },
      handleKeyDown: (_view, e) => {
        if (e.key === "Escape") {
          finish(true);
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor }) => {
      onReady(editor);
      requestAnimationFrame(() => {
        const pos = at.x || at.y ? editor.view.posAtCoords({ left: at.x, top: at.y })?.pos : undefined;
        editor.chain().focus(pos ?? "end").run();
      });
    },
    onDestroy: () => onReady(null),
  });

  const finish = (escaped = false) => {
    if (done.current || !editor) return;
    done.current = true;
    const doc = editor.getJSON() as RichDoc;
    onDone(doc, docToPlain(doc), escaped);
  };

  // position + type styles of the hidden block
  useLayoutEffect(() => {
    const el = frame.querySelector<HTMLElement>(`[data-edit="${CSS.escape(path)}"]`);
    if (!el) return;
    const fw = frame.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const k = 100 / fw.width;
    const s: CSSProperties = {
      left: `${(r.left - fw.left) * k}cqw`,
      top: `${(r.top - fw.top) * k}cqw`,
      width: `${Math.max(r.width, 40) * k}cqw`,
      minHeight: `${r.height * k}cqw`,
    };
    for (const p of COPY) (s as Record<string, string>)[p] = cs[p];
    s.fontSize = `${parseFloat(cs.fontSize) * k}cqw`;
    if (cs.lineHeight.endsWith("px")) s.lineHeight = String(parseFloat(cs.lineHeight) / parseFloat(cs.fontSize));
    if (wrap.current) Object.assign(wrap.current.style, s, { visibility: "visible" });
  }, [frame, path, styleKey]);

  // commit when the slide editor goes away (another block / slide selected)
  const finishRef = useRef(finish);
  useLayoutEffect(() => {
    finishRef.current = finish;
  });
  useLayoutEffect(() => () => finishRef.current(), []);

  const hl: CSSProperties = theme.highlight
    ? ({ "--hl-bg": theme.highlight, "--hl-fg": "#111" } as CSSProperties)
    : ({ "--hl-bg": "transparent", "--hl-fg": theme.accent } as CSSProperties);

  return (
    <div ref={wrap} className="absolute z-20" style={{ ...hl, visibility: "hidden" }} onMouseDown={(e) => e.stopPropagation()}>
      <EditorContent editor={editor} />
    </div>
  );
}
