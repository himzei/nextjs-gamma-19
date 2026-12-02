"use client";

import type Konva from "konva";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Label, Layer, Line, Rect, Stage, Tag, Text, Transformer } from "react-konva";

/*
 * Canvas layer over the active slide (Konva). It draws the hover / selection boxes of the
 * text blocks the slide renders (elements with data-edit), lets the selected block be
 * dragged (with snapping guides to the slide and to other blocks) and resized in width.
 * Text itself stays in the DOM; typing happens in the Tiptap editor over it.
 */

export type Box = { path: string; x: number; y: number; w: number; h: number };

const SNAP = 6;
const SELECT = "#2f6fe0";

export function measure(frame: HTMLElement): Box[] {
  const r = frame.getBoundingClientRect();
  return [...frame.querySelectorAll<HTMLElement>("[data-edit]")]
    .filter((el) => el.offsetParent !== null)
    .map((el) => {
      const b = el.getBoundingClientRect();
      return { path: el.dataset.edit!, x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    })
    .filter((b) => b.w > 0 && b.h > 0);
}

/** Picture boxes of the slide (elements with data-image), in px of the frame. */
export function measureImages(frame: HTMLElement): Omit<Box, "path">[] {
  const r = frame.getBoundingClientRect();
  return [...frame.querySelectorAll<HTMLElement>("[data-image]")]
    .map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    })
    .filter((b) => b.w > 0 && b.h > 0);
}

export default function KonvaLayer({
  frame,
  version,
  selected,
  editing,
  onSelect,
  onEdit,
  onMove,
  onResize,
  onImage,
}: {
  frame: HTMLElement;
  /** Changes whenever the slide re-renders, to re-measure the blocks. */
  version: unknown;
  selected: string | null;
  editing: boolean;
  onSelect: (path: string | null) => void;
  /** Start typing into `path` with the caret at a screen point. */
  onEdit: (path: string, at: { x: number; y: number }) => void;
  /** Move by a delta in px of the current slide width. */
  onMove: (path: string, dx: number, dy: number, width: number) => void;
  onResize: (path: string, newWidth: number, dx: number, width: number) => void;
  /** Double-click on the slide picture: open the media panel. */
  onImage?: () => void;
}) {
  const [size, setSize] = useState({ w: frame.clientWidth, h: frame.clientHeight });
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [images, setImages] = useState<Omit<Box, "path">[]>([]);
  const [imageHover, setImageHover] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const proxy = useRef<Konva.Rect>(null);
  const tr = useRef<Konva.Transformer>(null);
  const dragged = useRef(false);

  useLayoutEffect(() => {
    const update = () => {
      setSize({ w: frame.clientWidth, h: frame.clientHeight });
      setBoxes(measure(frame));
      setImages(measureImages(frame));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(frame);
    void document.fonts?.ready.then(update);
    // images / fonts can shift text a little after the first paint
    const t = setTimeout(update, 400);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, [frame, version]);

  const sel = boxes.find((b) => b.path === selected) ?? null;

  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    t.nodes(sel && proxy.current && !editing ? [proxy.current] : []);
    t.getLayer()?.batchDraw();
  }, [sel, editing]);

  const setCursor = (c: string) => {
    const stage = proxy.current?.getStage() ?? tr.current?.getStage();
    if (stage) stage.container().style.cursor = c;
  };

  const snap = (node: Konva.Rect) => {
    if (!sel) return;
    const w = node.width() * node.scaleX();
    const h = node.height();
    const others = boxes.filter((b) => b.path !== sel.path);
    const vLines = [0, size.w / 2, size.w, ...others.flatMap((b) => [b.x, b.x + b.w / 2, b.x + b.w])];
    const hLines = [0, size.h / 2, size.h, ...others.flatMap((b) => [b.y, b.y + b.h / 2, b.y + b.h])];
    const pick = (pos: number, len: number, lines: number[]) => {
      let best: { d: number; line: number; shift: number } | null = null;
      for (const edge of [0, len / 2, len]) {
        for (const line of lines) {
          const d = Math.abs(pos + edge - line);
          if (d < SNAP && (!best || d < best.d)) best = { d, line, shift: line - (pos + edge) };
        }
      }
      return best;
    };
    const sx = pick(node.x(), w, vLines);
    const sy = pick(node.y(), h, hLines);
    if (sx) node.x(node.x() + sx.shift);
    if (sy) node.y(node.y() + sy.shift);
    setGuides({ v: sx ? [sx.line] : [], h: sy ? [sy.line] : [] });
  };

  return (
    <Stage
      width={size.w}
      height={size.h}
      className="absolute inset-0 z-10"
      onMouseDown={(e) => {
        if (e.target === e.target.getStage()) onSelect(null);
      }}
      onTouchStart={(e) => {
        if (e.target === e.target.getStage()) onSelect(null);
      }}
    >
      <Layer>
        {/* the picture sits under the text boxes, so text wins where they overlap */}
        {onImage &&
          images.map((b, i) => (
            <Rect
              key={`img${i}`}
              x={b.x + 2}
              y={b.y + 2}
              width={b.w - 4}
              height={b.h - 4}
              fill="transparent"
              stroke={imageHover && !hover ? SELECT : undefined}
              strokeWidth={2}
              dash={[7, 5]}
              onMouseEnter={() => {
                setImageHover(true);
                setCursor("pointer");
              }}
              onMouseLeave={() => {
                setImageHover(false);
                setCursor("default");
              }}
              onMouseDown={() => onSelect(null)}
              onTouchStart={() => onSelect(null)}
              onDblClick={() => onImage()}
              onDblTap={() => onImage()}
            />
          ))}
        {onImage && imageHover && !hover && !editing && images[0] && (
          <Label x={images[0].x + images[0].w / 2} y={images[0].y + 14} offsetX={92} listening={false}>
            <Tag fill="rgba(20,26,48,0.82)" cornerRadius={14} pointerDirection="none" />
            <Text text="더블클릭하여 이미지 변경" fill="#fff" fontSize={13} fontStyle="600" padding={8} fontFamily="sans-serif" />
          </Label>
        )}
        {boxes.map((b) =>
          b.path === selected ? null : (
            <Rect
              key={b.path}
              x={b.x - 3}
              y={b.y - 2}
              width={b.w + 6}
              height={b.h + 4}
              fill="transparent"
              stroke={hover === b.path ? SELECT : undefined}
              strokeWidth={1.5}
              dash={[5, 4]}
              cornerRadius={3}
              onMouseEnter={() => {
                setHover(b.path);
                setCursor("pointer");
              }}
              onMouseLeave={() => {
                setHover(null);
                setCursor("default");
              }}
              onClick={() => onSelect(b.path)}
              onTap={() => onSelect(b.path)}
              onDblClick={(e) => onEdit(b.path, { x: e.evt.clientX, y: e.evt.clientY })}
              onDblTap={() => onEdit(b.path, { x: 0, y: 0 })}
            />
          ),
        )}

        {sel && (
          <Rect
            ref={proxy}
            key={`sel-${sel.path}-${sel.x}-${sel.y}-${sel.w}`}
            x={sel.x}
            y={sel.y}
            width={sel.w}
            height={sel.h}
            fill="transparent"
            stroke={editing ? SELECT : undefined}
            strokeWidth={editing ? 2 : 0}
            listening={!editing}
            draggable={!editing}
            onMouseEnter={() => setCursor("move")}
            onMouseLeave={() => setCursor("default")}
            onMouseDown={() => void (dragged.current = false)}
            onTouchStart={() => void (dragged.current = false)}
            onDragStart={() => void (dragged.current = true)}
            onDragMove={(e) => snap(e.target as Konva.Rect)}
            onDragEnd={(e) => {
              setGuides({ v: [], h: [] });
              onMove(sel.path, e.target.x() - sel.x, e.target.y() - sel.y, size.w);
            }}
            onClick={(e) => {
              // a second click on the selected block (without dragging) starts typing
              if (!dragged.current) onEdit(sel.path, { x: e.evt.clientX, y: e.evt.clientY });
            }}
            onTap={() => !dragged.current && onEdit(sel.path, { x: 0, y: 0 })}
            onTransformEnd={(e) => {
              const node = e.target as Konva.Rect;
              const w = Math.max(24, node.width() * node.scaleX());
              node.scaleX(1);
              node.width(w);
              onResize(sel.path, w, node.x() - sel.x, size.w);
            }}
          />
        )}

        <Transformer
          ref={tr}
          rotateEnabled={false}
          keepRatio={false}
          enabledAnchors={["middle-left", "middle-right"]}
          borderStroke={SELECT}
          borderStrokeWidth={2}
          anchorStroke={SELECT}
          anchorFill="#fff"
          anchorSize={10}
          anchorCornerRadius={5}
          padding={2}
          boundBoxFunc={(oldBox, box) => (box.width < 24 ? oldBox : box)}
        />

        {guides.v.map((x) => (
          <Line key={`v${x}`} points={[x, 0, x, size.h]} stroke="#e83e8c" strokeWidth={1} dash={[4, 4]} listening={false} />
        ))}
        {guides.h.map((y) => (
          <Line key={`h${y}`} points={[0, y, size.w, y]} stroke="#e83e8c" strokeWidth={1} dash={[4, 4]} listening={false} />
        ))}
      </Layer>
    </Stage>
  );
}
