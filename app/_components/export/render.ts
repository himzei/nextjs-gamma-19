/*
 * Slide export (browser only): rasterise rendered slides with html-to-image, then
 * pack them into PDF (jsPDF), PowerPoint (pptxgenjs) or PNG (a single file or a zip).
 * Libraries are imported lazily so they only load when someone exports.
 */

export type Quality = "low" | "standard" | "high";
export type Format = "pdf" | "pptx" | "png";

export const QUALITY: Record<Quality, { label: string; hint: string; scale: number; jpeg: number }> = {
  low: { label: "기본", hint: "더 작게 압축된 파일(낮은 품질)", scale: 1, jpeg: 0.72 },
  standard: { label: "표준(기본값)", hint: "추천", scale: 1.5, jpeg: 0.88 },
  high: { label: "상세", hint: "크기가 큰 파일(최고 품질)", scale: 2, jpeg: 0.95 },
};

/** CSS width the slides are laid out at before capture (output = this × scale). */
export const RENDER_WIDTH = 1280;
const RENDER_HEIGHT = 720;

/* ------------------------------------------------------------------ fonts */

const stripQuotes = (f: string) => f.trim().replace(/^["']|["']$/g, "");

/** Does a CSS unicode-range ("U+AC00-D7A3, U+0041") cover any of `codes`? */
function rangeHits(range: string, codes: Set<number>) {
  if (!range) return true;
  return range.split(",").some((part) => {
    const m = part.trim().replace(/^U\+/i, "");
    let lo: number;
    let hi: number;
    if (m.includes("?")) {
      lo = parseInt(m.replace(/\?/g, "0"), 16);
      hi = parseInt(m.replace(/\?/g, "F"), 16);
    } else if (m.includes("-")) {
      const [a, b] = m.split("-");
      lo = parseInt(a, 16);
      hi = parseInt(b, 16);
    } else lo = hi = parseInt(m, 16);
    for (const c of codes) if (c >= lo && c <= hi) return true;
    return false;
  });
}

async function toDataUrl(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/**
 * @font-face CSS with inlined font files, limited to the families the slides use and to
 * the unicode-range subsets that cover their text (Korean web fonts ship ~100 subsets).
 */
export async function fontEmbedCss(root: HTMLElement): Promise<string> {
  const families = new Set<string>();
  const codes = new Set<number>();
  for (const el of [root, ...root.querySelectorAll<HTMLElement>("*")]) {
    getComputedStyle(el).fontFamily.split(",").forEach((f) => families.add(stripQuotes(f)));
  }
  for (const ch of root.textContent ?? "") codes.add(ch.codePointAt(0)!);
  for (const ch of "0123456789 ") codes.add(ch.codePointAt(0)!);

  const rules: CSSFontFaceRule[] = [];
  for (const sheet of document.styleSheets) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue; // cross-origin stylesheet
    }
    for (const rule of list) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const fam = stripQuotes(rule.style.getPropertyValue("font-family"));
      if (families.has(fam) && rangeHits(rule.style.getPropertyValue("unicode-range"), codes)) rules.push(rule);
    }
  }

  const css = await Promise.all(
    rules.map(async (rule) => {
      let text = rule.cssText;
      const base = rule.parentStyleSheet?.href ?? location.href;
      for (const m of [...text.matchAll(/url\((["']?)([^"')]+)\1\)/g)]) {
        try {
          text = text.replace(m[0], `url(${await toDataUrl(new URL(m[2], base).href)})`);
        } catch {
          /* keep the remote url; the browser falls back to another font */
        }
      }
      return text;
    }),
  );
  return css.join("\n");
}

/* ------------------------------------------------------------------ capture */

export async function settle(root: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(
    [...root.querySelectorAll("img")].map((img) => (img.complete ? img.decode().catch(() => {}) : new Promise((r) => (img.onload = img.onerror = r)))),
  );
}

export type Captured = { canvas: HTMLCanvasElement; text: string };

/**
 * Capture each `[data-export-slide]` element in `root` (laid out at RENDER_WIDTH).
 * `onProgress(done, total)` is called after every slide.
 */
export async function captureSlides(root: HTMLElement, quality: Quality, onProgress: (done: number, total: number) => void): Promise<Captured[]> {
  const { toCanvas } = await import("html-to-image");
  const nodes = [...root.querySelectorAll<HTMLElement>("[data-export-slide]")];
  await settle(root);
  const fontCss = await fontEmbedCss(root);
  const out: Captured[] = [];
  for (const [i, node] of nodes.entries()) {
    const canvas = await toCanvas(node, {
      pixelRatio: QUALITY[quality].scale,
      width: RENDER_WIDTH,
      height: RENDER_HEIGHT,
      fontEmbedCSS: fontCss,
      cacheBust: false,
    });
    out.push({ canvas, text: node.innerText.replace(/\n{2,}/g, "\n").trim() });
    onProgress(i + 1, nodes.length);
  }
  return out;
}

/* ------------------------------------------------------------------ files */

export const safeName = (title: string) => (title.replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, " ").trim() || "presentation").slice(0, 80);

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const canvasBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("이미지를 만들지 못했어요"))), type, q));

export async function savePdf(slides: Captured[], quality: Quality, name: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [RENDER_WIDTH, RENDER_HEIGHT], hotfixes: ["px_scaling"], compress: true });
  slides.forEach((s, i) => {
    if (i > 0) pdf.addPage([RENDER_WIDTH, RENDER_HEIGHT], "landscape");
    pdf.addImage(s.canvas.toDataURL("image/jpeg", QUALITY[quality].jpeg), "JPEG", 0, 0, RENDER_WIDTH, RENDER_HEIGHT, undefined, "FAST");
  });
  download(pdf.output("blob"), `${name}.pdf`);
}

/** One full-bleed picture per slide; the slide's text goes into the speaker notes. */
export async function savePptx(slides: Captured[], quality: Quality, name: string) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9"; // 10 × 5.625 in
  pptx.title = name;
  for (const s of slides) {
    const slide = pptx.addSlide();
    slide.addImage({ data: s.canvas.toDataURL("image/jpeg", QUALITY[quality].jpeg), x: 0, y: 0, w: 10, h: 5.625 });
    if (s.text) slide.addNotes(s.text);
  }
  const blob = (await pptx.write({ outputType: "blob" })) as Blob;
  download(blob, `${name}.pptx`);
}

/** A single slide downloads as .png; several go into a .zip. */
export async function savePng(slides: Captured[], name: string, numbers: number[]) {
  if (slides.length === 1) {
    download(await canvasBlob(slides[0].canvas, "image/png"), `${name} - ${numbers[0]}.png`);
    return;
  }
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [i, s] of slides.entries()) {
    zip.file(`${String(numbers[i]).padStart(2, "0")}.png`, await canvasBlob(s.canvas, "image/png"));
  }
  download(await zip.generateAsync({ type: "blob" }), `${name} (PNG).zip`);
}
