/*
 * Split rendered slides into layers for the video (browser only):
 *   base  – the slide background alone (JPEG)
 *   frame – panels, boxes and overlays without text or photo (transparent PNG)
 *   image – the photo box (JPEG)
 *   texts – every text block on its own (transparent PNG), in reading order
 * Positions are percentages of the slide, so the video can be any size.
 */

import { fontEmbedCss, settle } from "../export/render";
import { VIDEO_W, type Layer } from "@/lib/video-types";

export type CapturedSlide = { base: string; frame: string; image?: Layer; texts: Layer[] };

/** Slides are laid out this wide before capture. */
export const CAPTURE_WIDTH = 1280;
const SCALE = VIDEO_W / CAPTURE_WIDTH;

// a captured element is drawn on its own canvas: drop whatever placed it on the slide
const ISOLATE = { position: "relative", left: "0", top: "0", right: "auto", bottom: "auto", margin: "0", translate: "none", transform: "none" };

const visible = (el: HTMLElement) => {
  if (el.offsetParent === null) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.opacity !== "0";
};

export async function captureVideoSlides(root: HTMLElement, onProgress: (done: number, total: number) => void): Promise<CapturedSlide[]> {
  const { toCanvas } = await import("html-to-image");
  const nodes = [...root.querySelectorAll<HTMLElement>("[data-export-slide]")];
  await settle(root);
  const fonts = await fontEmbedCss(root);
  const out: CapturedSlide[] = [];

  for (const [i, node] of nodes.entries()) {
    const slide = node.firstElementChild as HTMLElement;
    const box = slide.getBoundingClientRect();
    const place = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return {
        x: ((r.left - box.left) / box.width) * 100,
        y: ((r.top - box.top) / box.height) * 100,
        w: (r.width / box.width) * 100,
        h: (r.height / box.height) * 100,
        width: r.width,
        height: r.height,
      };
    };
    const snap = async (el: HTMLElement, type: "png" | "jpeg", opts: { width?: number; height?: number; isolate?: boolean; text?: boolean } = {}) => {
      const display = getComputedStyle(el).display === "inline" ? { display: "inline-block" } : {};
      const canvas = await toCanvas(el, {
        pixelRatio: SCALE,
        width: opts.width,
        height: opts.height,
        style: opts.isolate ? { ...ISOLATE, ...display } : undefined,
        fontEmbedCSS: opts.text ? fonts : undefined,
        skipFonts: !opts.text,
        cacheBust: false,
      });
      return canvas.toDataURL(type === "png" ? "image/png" : "image/jpeg", 0.9);
    };

    // 1. text blocks, top to bottom, left to right
    const textEls = [...slide.querySelectorAll<HTMLElement>("[data-edit]")]
      .filter(visible)
      .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return Math.abs(ra.top - rb.top) > 8 ? ra.top - rb.top : ra.left - rb.left;
      });
    const texts: Layer[] = [];
    for (const el of textEls) {
      const p = place(el);
      texts.push({ src: await snap(el, "png", { width: p.width, height: p.height, isolate: true, text: true }), x: p.x, y: p.y, w: p.w, h: p.h });
    }

    // 2. the photo box
    const imgEl = slide.querySelector<HTMLElement>("[data-image]");
    let image: Layer | undefined;
    if (imgEl && visible(imgEl)) {
      const p = place(imgEl);
      image = { src: await snap(imgEl, "jpeg", { width: p.width, height: p.height, isolate: true }), x: p.x, y: p.y, w: p.w, h: p.h };
    }

    // 3. frame: no text, no photo, no background
    const restore: [HTMLElement, string][] = [];
    const hide = (el: HTMLElement) => {
      restore.push([el, el.style.visibility]);
      el.style.visibility = "hidden";
    };
    textEls.forEach(hide);
    if (imgEl) hide(imgEl);
    const bg = slide.style.background;
    slide.style.background = "transparent";
    const frame = await snap(slide, "png", { width: CAPTURE_WIDTH, height: CAPTURE_WIDTH * (9 / 16) });
    slide.style.background = bg;

    // 4. base: the background alone
    const inner = slide.firstElementChild as HTMLElement | null;
    if (inner) hide(inner);
    const base = await snap(slide, "jpeg", { width: CAPTURE_WIDTH, height: CAPTURE_WIDTH * (9 / 16) });
    for (const [el, v] of restore.reverse()) el.style.visibility = v;

    out.push({ base, frame, image, texts });
    onProgress(i + 1, nodes.length);
  }
  return out;
}
