"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FONTS, SIZES, SWATCHES, cqwToPx, fontLabel, pxToCqw } from "@/lib/slide-edit";
import type { TextEdit, Theme } from "@/lib/templates/types";

/*
 * Text formatting for the selected block. With text highlighted while typing, changes go to
 * that text (Tiptap marks); otherwise they apply to the whole block (stored as block styles).
 */

type Props = {
  path: string;
  edit?: TextEdit;
  theme: Theme;
  editor: Editor | null;
  onPatch: (p: Partial<TextEdit>) => void;
  onReset: () => void;
  onDelete: () => void;
};

/** The selected block element on the active slide (for its current computed styles). */
function blockEl(path: string) {
  return document.querySelector<HTMLElement>(`[data-active-slide] [data-edit="${CSS.escape(path)}"]`);
}

function useComputed(path: string, dep: unknown) {
  const [v, setV] = useState({ px: 0, color: "#000000", bold: false, italic: false, underline: false, align: "left" });
  useEffect(() => {
    // read after the slide has painted the latest edit
    const id = requestAnimationFrame(() => {
      const el = blockEl(path);
      const frame = el?.closest<HTMLElement>("[data-active-slide]");
      if (!el || !frame) return;
      const cs = getComputedStyle(el);
      setV({
        px: Math.round((parseFloat(cs.fontSize) / frame.clientWidth) * 1280),
        color: rgbToHex(cs.color),
        bold: Number(cs.fontWeight) >= 600,
        italic: cs.fontStyle === "italic",
        underline: cs.textDecorationLine.includes("underline"),
        align: cs.textAlign === "center" || cs.textAlign === "right" ? cs.textAlign : "left",
      });
    });
    return () => cancelAnimationFrame(id);
  }, [path, dep]);
  return v;
}

function rgbToHex(rgb: string) {
  const m = rgb.match(/\d+(\.\d+)?/g);
  if (!m) return "#000000";
  return "#" + m.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("");
}

export default function FormatBar({ path, edit, theme, editor, onPatch, onReset, onDelete }: Props) {
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            range: !e.state.selection.empty,
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            highlight: e.isActive("highlight"),
            font: (e.getAttributes("textStyle").fontFamily as string | undefined) ?? null,
            size: (e.getAttributes("textStyle").fontSize as string | undefined) ?? null,
            color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
          }
        : null,
  });
  const computed = useComputed(path, edit);
  const marks = Boolean(editor && st?.range);
  const chain = () => editor!.chain().focus();

  const font = marks ? st?.font ?? "" : edit?.fontFamily ?? "";
  const px = marks && st?.size ? cqwToPx(parseFloat(st.size)) : edit?.fontSize ? cqwToPx(edit.fontSize) : computed.px;
  const color = (marks && st?.color) || edit?.color || computed.color;
  const bold = marks ? st!.bold : edit?.bold ?? computed.bold;
  const italic = marks ? st!.italic : edit?.italic ?? computed.italic;
  const underline = marks ? st!.underline : edit?.underline ?? computed.underline;
  const align = edit?.align ?? computed.align;

  const setFont = (v: string) => {
    if (marks) (v ? chain().setFontFamily(v) : chain().unsetFontFamily()).run();
    else onPatch({ fontFamily: v || undefined });
  };
  const setSize = (n: number) => {
    const c = pxToCqw(Math.min(Math.max(n, 8), 200));
    if (marks) chain().setFontSize(`${c}cqw`).run();
    else onPatch({ fontSize: c });
  };
  const setColor = (v: string | null) => {
    if (marks) (v ? chain().setColor(v) : chain().unsetColor()).run();
    else onPatch({ color: v ?? undefined });
  };
  const toggle = (k: "bold" | "italic" | "underline", cur: boolean) => {
    if (marks) {
      const c = chain();
      (k === "bold" ? c.toggleBold() : k === "italic" ? c.toggleItalic() : c.toggleUnderline()).run();
    } else onPatch({ [k]: !cur });
  };

  return (
    <div
      className="flex items-center gap-1"
      // keep the text selection in the editor while using the bar
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest("select,input")) e.preventDefault();
      }}
    >
      <span className="mr-1 rounded-md bg-[#eef3fd] px-2 py-1 text-[12.5px] font-semibold text-[#2f6fe0]">
        {marks ? "선택한 글자" : "텍스트 블록"}
      </span>

      <select
        aria-label="글꼴"
        value={FONTS.some((f) => f.value === font) ? font : ""}
        onChange={(e) => setFont(e.target.value)}
        className="h-9 w-[132px] rounded-lg border border-[#e1e4eb] bg-white px-2 text-[14px] hover:border-[#b8c4dc]"
        title={fontLabel(font)}
      >
        {FONTS.map((f) => (
          <option key={f.label} value={f.value} style={{ fontFamily: f.value || undefined }}>
            {f.label}
          </option>
        ))}
      </select>

      <div className="flex h-9 items-center rounded-lg border border-[#e1e4eb] bg-white">
        <IconBtn label="글자 작게" onClick={() => setSize(px - 2)}>
          <path d="M5 12h14" />
        </IconBtn>
        <select
          aria-label="글자 크기"
          value={SIZES.includes(px) ? px : ""}
          onChange={(e) => setSize(Number(e.target.value))}
          className="h-full w-[52px] appearance-none bg-transparent text-center text-[14px] tabular-nums"
        >
          {!SIZES.includes(px) && <option value="">{px}</option>}
          {SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <IconBtn label="글자 크게" onClick={() => setSize(px + 2)}>
          <path d="M12 5v14M5 12h14" />
        </IconBtn>
      </div>

      <ColorPicker value={color} theme={theme} onPick={setColor} />

      <Sep />
      <IconBtn label="굵게 (Ctrl+B)" active={bold} onClick={() => toggle("bold", bold)}>
        <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />
      </IconBtn>
      <IconBtn label="기울임 (Ctrl+I)" active={italic} onClick={() => toggle("italic", italic)}>
        <path d="M10 5h8M6 19h8M14 5l-4 14" />
      </IconBtn>
      <IconBtn label="밑줄 (Ctrl+U)" active={underline} onClick={() => toggle("underline", underline)}>
        <path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" />
      </IconBtn>
      {editor && (
        <IconBtn
          label="형광펜 (선택한 글자)"
          active={st?.highlight}
          disabled={!marks}
          onClick={() => chain().toggleHighlight().run()}
        >
          <path d="m9 11 6-6 4 4-6 6zM9 11l-4 4v4h4l4-4M4 21h16" />
        </IconBtn>
      )}

      <Sep />
      {(["left", "center", "right"] as const).map((a) => (
        <IconBtn key={a} label={{ left: "왼쪽 정렬", center: "가운데 정렬", right: "오른쪽 정렬" }[a]} active={align === a} onClick={() => onPatch({ align: a })}>
          {a === "left" && <path d="M4 6h16M4 12h10M4 18h13" />}
          {a === "center" && <path d="M4 6h16M7 12h10M5.5 18h13" />}
          {a === "right" && <path d="M4 6h16M10 12h10M7 18h13" />}
        </IconBtn>
      ))}

      <Sep />
      <button
        onClick={onReset}
        title="이 블록의 위치·글꼴·서식을 템플릿 기본값으로 되돌립니다"
        className="h-9 rounded-lg px-2.5 text-[14px] font-medium text-[#3a4160] hover:bg-[#f2f4f8]"
      >
        원래대로
      </button>
      <IconBtn label="블록 숨기기 (Delete)" danger onClick={onDelete}>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
      </IconBtn>
    </div>
  );
}

function Sep() {
  return <span className="mx-1 h-6 w-px bg-[#e4e7ee]" />;
}

function IconBtn({
  label,
  onClick,
  active,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-lg disabled:opacity-35 ${
        active ? "bg-[#e3ecfd] text-[#1d4fd8]" : danger ? "text-[#c0392b] hover:bg-[#fdf0ee]" : "text-[#1b2240] hover:bg-[#f2f4f8]"
      }`}
    >
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

function ColorPicker({ value, theme, onPick }: { value: string; theme: Theme; onPick: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const themeColors = [...new Set([theme.fg, theme.accent, theme.muted, theme.accentFg, theme.highlight].filter(Boolean) as string[])];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="글자 색"
        aria-expanded={open}
        title="글자 색"
        className="flex h-9 flex-col items-center justify-center rounded-lg px-2 hover:bg-[#f2f4f8]"
      >
        <span className="text-[16px] font-bold leading-none">가</span>
        <span className="mt-0.5 h-1 w-5 rounded-full border border-black/10" style={{ background: value }} />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-40 w-[232px] rounded-xl border border-[#e4e7ee] bg-white p-3 shadow-[0_12px_32px_rgba(20,30,60,0.16)]">
          <p className="mb-1.5 text-[12px] text-[#8a90a2]">테마 색</p>
          <div className="mb-3 flex gap-1.5">
            {themeColors.map((c) => (
              <Swatch key={c} color={c} active={value.toLowerCase() === c.toLowerCase()} onClick={() => onPick(c)} />
            ))}
          </div>
          <p className="mb-1.5 text-[12px] text-[#8a90a2]">기본 색</p>
          <div className="grid grid-cols-8 gap-1.5">
            {SWATCHES.map((c) => (
              <Swatch key={c} color={c} active={value.toLowerCase() === c} onClick={() => onPick(c)} />
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <label className="flex items-center gap-2 text-[13px] text-[#4b5163]">
              <input type="color" value={value} onChange={(e) => onPick(e.target.value)} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
              직접 고르기
            </label>
            <button onClick={() => onPick(null)} className="rounded-md px-2 py-1 text-[13px] text-[#4b5163] hover:bg-[#f2f4f8]">
              기본값
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={`색 ${color}`}
      className={`size-6 rounded-full border border-black/10 ${active ? "ring-2 ring-[#2f6fe0] ring-offset-1" : ""}`}
      style={{ background: color }}
    />
  );
}
