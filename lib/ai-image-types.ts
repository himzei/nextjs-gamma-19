/** AI image options shared by the media panel (client) and the /api/ai-image routes (server). */

export type StyleGroup = "추천" | "사진" | "일러스트" | "추상적";

export type ArtStyle = {
  id: string;
  label: string;
  group: Exclude<StyleGroup, "추천">;
  /** Appended to the prompt sent to the image model. */
  suffix: string;
  /** CSS background for the style card (no sample images are shipped). */
  swatch: string;
  recommended?: boolean;
};

export const STYLE_GROUPS: StyleGroup[] = ["추천", "사진", "일러스트", "추상적"];

export const ART_STYLES: ArtStyle[] = [
  {
    id: "auto",
    label: "자동",
    group: "사진",
    suffix: "",
    swatch: "linear-gradient(135deg,#eef1f6,#dfe5ef)",
    recommended: true,
  },
  {
    id: "photo",
    label: "사실적 사진",
    group: "사진",
    suffix: "photorealistic photograph, natural light, shallow depth of field, high detail",
    swatch: "linear-gradient(135deg,#c9b8a3,#6f7f8f)",
    recommended: true,
  },
  {
    id: "cinematic",
    label: "시네마틱",
    group: "사진",
    suffix: "cinematic film still, dramatic lighting, anamorphic, rich color grading",
    swatch: "linear-gradient(135deg,#1f2a44,#d38b4a)",
  },
  {
    id: "product",
    label: "제품 사진",
    group: "사진",
    suffix: "studio product photography, soft box lighting, clean seamless background",
    swatch: "linear-gradient(135deg,#ffffff,#d9dde5)",
  },
  {
    id: "flat",
    label: "플랫 일러스트",
    group: "일러스트",
    suffix: "flat vector illustration, simple shapes, clean lines, limited palette, no text",
    swatch: "linear-gradient(135deg,#ffd166,#06d6a0)",
    recommended: true,
  },
  {
    id: "riso",
    label: "리소그래프",
    group: "일러스트",
    suffix: "risograph print illustration, grainy texture, two spot inks, fluorescent pink and sunflower yellow, no text",
    swatch: "linear-gradient(135deg,#ff5fa2,#ffd23f)",
    recommended: true,
  },
  {
    id: "watercolor",
    label: "수채화",
    group: "일러스트",
    suffix: "soft watercolor painting, paper texture, gentle washes of color",
    swatch: "linear-gradient(135deg,#a8d8ea,#f6c6ea)",
  },
  {
    id: "3d",
    label: "3D 렌더",
    group: "일러스트",
    suffix: "3d render, soft clay material, pastel colors, isometric, studio lighting",
    swatch: "linear-gradient(135deg,#b8c0ff,#ffd6e0)",
  },
  {
    id: "symbol",
    label: "심볼",
    group: "추상적",
    suffix: "minimal symbolic icon-like illustration, single centered object, bold silhouette, plain background, no text",
    swatch: "linear-gradient(135deg,#2b3250,#5b9cf5)",
  },
  {
    id: "night",
    label: "밤하늘 패턴",
    group: "추상적",
    suffix: "decorative night sky pattern, stars, crescent moons, deep indigo, gold and pink accents",
    swatch: "radial-gradient(circle at 30% 30%,#f2c14e 0 8%,transparent 9%),linear-gradient(135deg,#141a3c,#3a3f8f)",
  },
  {
    id: "gradient",
    label: "추상 그라디언트",
    group: "추상적",
    suffix: "abstract smooth gradient mesh, flowing shapes, soft grain, modern",
    swatch: "linear-gradient(135deg,#7f5af0,#2cb67d)",
  },
  {
    id: "geometric",
    label: "기하학 패턴",
    group: "추상적",
    suffix: "abstract geometric pattern, bold shapes, bauhaus inspired, balanced composition",
    swatch: "conic-gradient(from 45deg,#ef476f,#ffd166,#118ab2,#ef476f)",
  },
];

export const RATIOS = [
  { id: "16:9", w: 16, h: 9 },
  { id: "4:3", w: 4, h: 3 },
  { id: "1:1", w: 1, h: 1 },
  { id: "3:4", w: 3, h: 4 },
  { id: "9:16", w: 9, h: 16 },
] as const;
export type RatioId = (typeof RATIOS)[number]["id"];

/** Pixel size for a ratio, long side 1280. */
export function ratioSize(id: RatioId) {
  const r = RATIOS.find((x) => x.id === id) ?? RATIOS[0];
  const k = 1280 / Math.max(r.w, r.h);
  return { width: Math.round((r.w * k) / 16) * 16, height: Math.round((r.h * k) / 16) * 16 };
}

/** Ratio closest to a box's aspect. */
export function nearestRatio(w: number, h: number): RatioId {
  const a = w / h;
  return RATIOS.reduce((best, r) => (Math.abs(Math.log(r.w / r.h / a)) < Math.abs(Math.log(best.w / best.h / a)) ? r : best)).id;
}

export const MAX_PROMPT = 1000;

/** Same-origin URL of a generated image; the same prompt + seed + size always gives the same picture. */
export function aiImageUrl(prompt: string, ratio: RatioId, seed: number) {
  const { width, height } = ratioSize(ratio);
  const sp = new URLSearchParams({ prompt: prompt.slice(0, MAX_PROMPT), w: String(width), h: String(height), seed: String(seed) });
  return `/api/ai-image?${sp}`;
}

export const HAS_HANGUL = /[가-힣]/;
