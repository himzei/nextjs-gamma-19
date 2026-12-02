"use client";

import type { Editor } from "@tiptap/react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { getField, isPlainDoc, patchEdit, setField } from "@/lib/slide-edit";
import type { Slide, Theme } from "@/lib/templates/types";
import { EditingCtx } from "../slides/Editable";
import SlideView from "../slides/SlideView";

// Konva and Tiptap only run in the browser.
const KonvaLayer = dynamic(() => import("./KonvaLayer"), { ssr: false });
const TextEditor = dynamic(() => import("./TextEditor"), { ssr: false });

export type TextSelection = { path: string; editing: boolean; at: { x: number; y: number } } | null;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** The active slide in the editor: click a text to select it, drag to move, click again to type. */
export default function SlideEditor({
  slide,
  theme,
  eager,
  sel,
  onSel,
  onCommit,
  onEditor,
  onImage,
}: {
  slide: Slide;
  theme: Theme;
  eager?: boolean;
  sel: TextSelection;
  onSel: (s: TextSelection) => void;
  onCommit: (s: Slide) => void;
  onEditor: (e: Editor | null) => void;
  /** Double-click on the slide picture. */
  onImage?: () => void;
}) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const latest = useRef(slide);
  useEffect(() => {
    latest.current = slide;
  }, [slide]);

  // keyboard on a selected (not typing) block: arrows nudge, Delete hides, Enter types, Esc deselects
  useEffect(() => {
    if (!sel || sel.editing) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      const cur = latest.current.edits?.[sel.path];
      const step = e.shiftKey ? 1 : 0.25;
      const nudge: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (nudge[e.key]) {
        e.preventDefault();
        const [dx, dy] = nudge[e.key];
        onCommit(patchEdit(latest.current, sel.path, { dx: r3((cur?.dx ?? 0) + dx), dy: r3((cur?.dy ?? 0) + dy) }));
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        onCommit(patchEdit(latest.current, sel.path, { hidden: true }));
        onSel(null);
      } else if (e.key === "Enter") {
        e.preventDefault();
        onSel({ ...sel, editing: true, at: { x: 0, y: 0 } });
      } else if (e.key === "Escape") onSel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel, onSel, onCommit]);

  const editing = sel?.editing ? sel.path : null;
  const edit = sel ? slide.edits?.[sel.path] : undefined;

  return (
    <div ref={setFrame} className="@container relative w-full" data-active-slide="">
      <EditingCtx.Provider value={editing}>
        <SlideView slide={slide} theme={theme} eager={eager} />
      </EditingCtx.Provider>

      {frame && (
        <KonvaLayer
          frame={frame}
          version={slide}
          selected={sel?.path ?? null}
          editing={Boolean(editing)}
          onImage={onImage}
          onSelect={(path) => onSel(path ? { path, editing: false, at: { x: 0, y: 0 } } : null)}
          onEdit={(path, at) => onSel({ path, editing: true, at })}
          onMove={(path, dx, dy, w) => {
            if (!dx && !dy) return;
            const cur = latest.current.edits?.[path];
            const k = 100 / w;
            onCommit(patchEdit(latest.current, path, { dx: r3((cur?.dx ?? 0) + dx * k), dy: r3((cur?.dy ?? 0) + dy * k) }));
          }}
          onResize={(path, width, dx, w) => {
            const cur = latest.current.edits?.[path];
            const k = 100 / w;
            onCommit(patchEdit(latest.current, path, { width: r3(width * k), dx: r3((cur?.dx ?? 0) + dx * k) || undefined }));
          }}
        />
      )}

      {frame && sel?.editing && (
        <TextEditor
          key={sel.path}
          frame={frame}
          path={sel.path}
          initial={edit?.doc ?? getField(slide, sel.path) ?? ""}
          theme={theme}
          at={sel.at}
          styleKey={JSON.stringify({ ...edit, doc: undefined })}
          onReady={onEditor}
          onDone={(doc, plain, escaped) => {
            const path = sel.path;
            const base = latest.current;
            const before = getField(base, path);
            let next = setField(base, path, plain);
            next = isPlainDoc(doc) ? (next.edits?.[path]?.doc ? patchEdit(next, path, { doc: undefined }) : next) : patchEdit(next, path, { doc });
            if (before !== plain || JSON.stringify(base.edits?.[path]?.doc) !== JSON.stringify(next.edits?.[path]?.doc)) onCommit(next);
            if (escaped) onSel({ path, editing: false, at: { x: 0, y: 0 } });
          }}
        />
      )}
    </div>
  );
}


