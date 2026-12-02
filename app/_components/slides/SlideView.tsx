import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { Img, Slide, Theme } from "@/lib/templates/types";
import { E, EditScope } from "./Editable";

/*
 * Renders one 16:9 slide. The frame is a CSS size container and every length below is in
 * `cqw` (1cqw = 1% of the slide width), so the same slide renders identically as a
 * 200px thumbnail, in the viewer, or fullscreen.
 */

const cq = (n: number) => `${n}cqw`;

const HEADING_CLASS: Record<Theme["heading"], string> = {
  sans: "font-sans font-bold tracking-[-0.025em]",
  serif: "font-serif font-semibold tracking-[-0.01em]",
  hand: "font-hand",
  display: "font-display",
};
/* Handwritten / display faces have smaller x-heights; nudge them up to match. */
const HEADING_SCALE: Record<Theme["heading"], number> = { sans: 1, serif: 1, hand: 1.4, display: 1.05 };

type Ctx = { theme: Theme; eager?: boolean };

/** A tint of `color` at `pct`% opacity. */
const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

type TextTag = "p" | "h1" | "h2" | "h3" | "blockquote";

function Heading({
  theme,
  size,
  as: Tag = "h2",
  path,
  style,
  children,
}: Ctx & { size: number; as?: TextTag; path?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <E
      as={Tag}
      path={path}
      className={HEADING_CLASS[theme.heading]}
      style={{
        fontSize: cq(size * HEADING_SCALE[theme.heading]),
        lineHeight: theme.heading === "hand" ? 1.05 : 1.2,
        ...style,
      }}
    >
      {children}
    </E>
  );
}

/** Title text where **this** is highlighted (marker or accent color). */
function Rich({ theme, text, onAccent = false }: Ctx & { text: string; onAccent?: boolean }) {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) => {
    if (!part.startsWith("**")) return part;
    const inner = part.slice(2, -2);
    const style: CSSProperties = theme.highlight
      ? {
          background: theme.highlight,
          color: "#111",
          padding: "0 0.18em",
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
        }
      : { background: "transparent", color: onAccent ? theme.accentFg : theme.accent };
    return (
      <mark key={i} style={style}>
        {inner}
      </mark>
    );
  });
}

function Eyebrow({ theme, children, color, path }: Ctx & { children: ReactNode; color?: string; path?: string }) {
  return (
    <E path={path} style={{ fontSize: cq(1.25), letterSpacing: "0.06em", fontWeight: 600, color: color ?? theme.accent }}>
      {children}
    </E>
  );
}

function Body({
  theme,
  children,
  size = 1.55,
  style,
  path,
}: Ctx & { children: ReactNode; size?: number; style?: CSSProperties; path?: string }) {
  return (
    <E path={path} style={{ fontSize: cq(size), lineHeight: 1.6, color: theme.muted, ...style }}>
      {children}
    </E>
  );
}

function Photo({ img, style, eager }: { img: Img; style?: CSSProperties; eager?: boolean }) {
  return (
    // data-image: the slide editor offers "double-click to change" on this box
    <div className="relative overflow-hidden" style={style} data-image="">
      <Image src={img.src} alt={img.alt} fill unoptimized loading={eager ? "eager" : "lazy"} className="object-cover" />
    </div>
  );
}

function Title({ theme, title, intro }: Ctx & { title: string; intro?: string }) {
  return (
    <div style={{ marginBottom: cq(2.6) }}>
      <Heading theme={theme} size={3.3} path="title">
        <Rich theme={theme} text={title} />
      </Heading>
      {intro && (
        <Body theme={theme} path="intro" style={{ marginTop: cq(0.9) }}>
          {intro}
        </Body>
      )}
    </div>
  );
}

const PAD: CSSProperties = { padding: `${cq(5)} ${cq(6)}` };

/* ------------------------------------------------------------------ layouts */

function Cover({ theme, slide, eager }: Ctx & { slide: Extract<Slide, { type: "cover" }> }) {
  const text = (onAccent: boolean) => (
    <>
      {slide.eyebrow && (
        <Eyebrow theme={theme} path="eyebrow" color={onAccent ? tint(theme.accentFg, 80) : undefined}>
          {slide.eyebrow}
        </Eyebrow>
      )}
      <Heading theme={theme} as="h1" size={slide.variant === "box" ? 3.9 : 5.2} path="title" style={{ marginTop: cq(1.2) }}>
        <Rich theme={theme} text={slide.title} onAccent={onAccent} />
      </Heading>
      {slide.subtitle && (
        <Body
          theme={theme}
          size={1.8}
          path="subtitle"
          style={{ marginTop: cq(1.6), color: onAccent ? tint(theme.accentFg, 85) : theme.muted }}
        >
          {slide.subtitle}
        </Body>
      )}
    </>
  );

  if (slide.variant === "split") {
    return (
      <div className="absolute inset-0 grid grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col justify-between" style={PAD}>
          <div />
          <div>{text(false)}</div>
          {slide.meta ? <Body theme={theme} size={1.3} path="meta">{slide.meta}</Body> : <div />}
        </div>
        <Photo img={slide.image} eager={eager} style={{ height: "100%" }} />
      </div>
    );
  }

  if (slide.variant === "box") {
    return (
      <div className="absolute inset-0">
        <Photo img={slide.image} eager={eager} style={{ position: "absolute", inset: 0 }} />
        <div
          className="absolute"
          style={{
            left: cq(5),
            bottom: cq(5),
            width: "54%",
            padding: cq(3),
            background: theme.accent,
            color: theme.accentFg,
          }}
        >
          {text(true)}
          {slide.meta && (
            <E path="meta" style={{ marginTop: cq(2), fontSize: cq(1.25), color: tint(theme.accentFg, 75) }}>
              {slide.meta}
            </E>
          )}
        </div>
      </div>
    );
  }

  // "image": photo behind, fading into the theme background on the left
  return (
    <div className="absolute inset-0">
      <Photo img={slide.image} eager={eager} style={{ position: "absolute", inset: 0 }} />
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(90deg, ${theme.bg} 0%, ${tint(theme.bg, 88)} 38%, ${tint(theme.bg, 20)} 72%, transparent 100%)`,
        }}
      />
      <div className="relative flex h-full flex-col justify-between" style={{ ...PAD, width: "62%" }}>
        <div />
        <div>{text(false)}</div>
        {slide.meta ? <Body theme={theme} size={1.3} path="meta">{slide.meta}</Body> : <div />}
      </div>
    </div>
  );
}

function Bullets({ theme, slide, eager }: Ctx & { slide: Extract<Slide, { type: "bullets" }> }) {
  const list = (
    <ol className="flex flex-col" style={{ gap: cq(1.7) }}>
      {slide.items.map((item, i) => (
        <li key={i} className="flex items-start" style={{ gap: cq(1.4) }}>
          <span
            className="grid shrink-0 place-items-center rounded-full font-bold"
            style={{ width: cq(2.6), height: cq(2.6), fontSize: cq(1.2), background: theme.accent, color: theme.accentFg }}
          >
            {i + 1}
          </span>
          <div>
            <E path={`items.${i}.title`} style={{ fontSize: cq(1.75), fontWeight: 700, lineHeight: 1.35 }}>
              {item.title}
            </E>
            {item.body && (
              <Body theme={theme} size={1.4} path={`items.${i}.body`} style={{ marginTop: cq(0.3) }}>
                {item.body}
              </Body>
            )}
          </div>
        </li>
      ))}
    </ol>
  );

  if (!slide.image) {
    return (
      <div className="absolute inset-0" style={PAD}>
        <Title theme={theme} title={slide.title} intro={slide.intro} />
        {list}
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid grid-cols-[1.15fr_0.85fr]">
      <div className="flex flex-col justify-center" style={PAD}>
        <Title theme={theme} title={slide.title} intro={slide.intro} />
        {list}
      </div>
      <Photo img={slide.image} eager={eager} style={{ height: "100%" }} />
    </div>
  );
}

function Cards({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "cards" }> }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-center" style={PAD}>
      <Title theme={theme} title={slide.title} intro={slide.intro} />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${slide.cards.length}, 1fr)`, gap: cq(1.6) }}>
        {slide.cards.map((card, i) => (
          <div
            key={i}
            style={{
              background: theme.surface,
              border: `1px solid ${theme.line}`,
              borderRadius: cq(1.1),
              padding: cq(2.2),
              minHeight: cq(17),
            }}
          >
            <p style={{ fontSize: cq(1.25), fontWeight: 700, color: theme.accent }}>{String(i + 1).padStart(2, "0")}</p>
            <Heading theme={theme} as="h3" size={1.95} path={`cards.${i}.title`} style={{ marginTop: cq(1.6) }}>
              {card.title}
            </Heading>
            <Body theme={theme} size={1.35} path={`cards.${i}.body`} style={{ marginTop: cq(0.8) }}>
              {card.body}
            </Body>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stats({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "stats" }> }) {
  return (
    <div className="absolute inset-0 flex flex-col justify-center" style={PAD}>
      <Title theme={theme} title={slide.title} intro={slide.intro} />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${slide.stats.length}, 1fr)`, gap: cq(2) }}>
        {slide.stats.map((s, i) => (
          <div key={i} style={{ borderTop: `${cq(0.3)} solid ${theme.accent}`, paddingTop: cq(1.8) }}>
            <Heading theme={theme} as="p" size={4.4} path={`stats.${i}.value`} style={{ color: theme.accent, whiteSpace: "nowrap" }}>
              {s.value}
            </Heading>
            <Body theme={theme} size={1.4} path={`stats.${i}.label`} style={{ marginTop: cq(0.8) }}>
              {s.label}
            </Body>
            {s.delta && (
              <E
                as="span"
                path={`stats.${i}.delta`}
                className="inline-block rounded-full font-semibold"
                style={{
                  marginTop: cq(1),
                  padding: `${cq(0.3)} ${cq(0.9)}`,
                  fontSize: cq(1.15),
                  background: tint(theme.accent, 16),
                  color: theme.accent,
                }}
              >
                {s.delta}
              </E>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Chart({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "chart" }> }) {
  const max = Math.max(...slide.bars.map((b) => b.value));
  const min = slide.min ?? 0;
  const pct = (v: number) => (slide.min === undefined ? v / max : 0.08 + (0.92 * (v - min)) / (max - min));
  const fmt = (v: number) => `${v.toLocaleString()}${slide.unit ?? ""}`;

  return (
    <div className="absolute inset-0 flex flex-col" style={PAD}>
      <Title theme={theme} title={slide.title} intro={slide.intro} />
      <div className="flex min-h-0 flex-1" style={{ gap: cq(3) }}>
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="flex flex-1 items-end"
            style={{ gap: cq(1.2), borderBottom: `1px solid ${theme.line}` }}
          >
            {slide.bars.map((b, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
                <span
                  style={{
                    fontSize: cq(1.15),
                    fontWeight: 600,
                    marginBottom: cq(0.5),
                    color: b.highlight ? theme.accent : theme.muted,
                  }}
                >
                  {fmt(b.value)}
                </span>
                <div
                  className="w-full"
                  style={{
                    height: `${pct(b.value) * 82}%`,
                    background: b.highlight ? theme.accent : tint(theme.accent, 30),
                    borderRadius: `${cq(0.5)} ${cq(0.5)} 0 0`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="flex" style={{ gap: cq(1.2), marginTop: cq(0.8) }}>
            {slide.bars.map((b, i) => (
              <span key={i} className="flex-1 text-center" style={{ fontSize: cq(1.15), color: theme.muted }}>
                {b.label}
              </span>
            ))}
          </div>
        </div>
        {slide.note && (
          <div
            className="flex flex-col justify-center self-stretch"
            style={{
              width: "27%",
              background: theme.surface,
              border: `1px solid ${theme.line}`,
              borderRadius: cq(1.1),
              padding: cq(2.2),
            }}
          >
            <Heading theme={theme} as="p" size={3.4} path="note.value" style={{ color: theme.accent }}>
              {slide.note.value}
            </Heading>
            <Body theme={theme} size={1.35} path="note.body" style={{ marginTop: cq(1) }}>
              {slide.note.body}
            </Body>
          </div>
        )}
      </div>
    </div>
  );
}

function Table({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "table" }> }) {
  const last = slide.rows.length - 1;
  return (
    <div className="absolute inset-0 flex flex-col justify-center" style={PAD}>
      <Title theme={theme} title={slide.title} intro={slide.intro} />
      <table className="w-full border-collapse" style={{ fontSize: cq(1.45) }}>
        <thead>
          <tr style={{ borderBottom: `${cq(0.22)} solid ${theme.accent}` }}>
            {slide.columns.map((c, i) => (
              <E
                as="th"
                key={i}
                path={`columns.${i}`}
                className="text-left"
                style={{ padding: `${cq(0.9)} ${cq(1.2)}`, color: theme.muted, fontWeight: 600, fontSize: cq(1.25) }}
              >
                {c}
              </E>
            ))}
          </tr>
        </thead>
        <tbody>
          {slide.rows.map((row, r) => {
            const total = slide.totalRow && r === last;
            return (
              <tr
                key={r}
                style={{
                  borderBottom: `1px solid ${theme.line}`,
                  background: total ? theme.surface : undefined,
                  fontWeight: total ? 700 : undefined,
                }}
              >
                {row.map((cell, c) => (
                  <E
                    as="td"
                    key={c}
                    path={`rows.${r}.${c}`}
                    style={{
                      padding: `${cq(0.85)} ${cq(1.2)}`,
                      fontWeight: c === 0 || c === slide.highlightCol ? 700 : undefined,
                      color: c === slide.highlightCol ? theme.accent : undefined,
                    }}
                  >
                    {cell}
                  </E>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Timeline({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "timeline" }> }) {
  const dot = 1.6;
  return (
    <div className="absolute inset-0 flex flex-col justify-center" style={PAD}>
      <Title theme={theme} title={slide.title} intro={slide.intro} />
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${slide.steps.length}, 1fr)`, gap: cq(2) }}>
        <div
          className="absolute"
          style={{ left: 0, right: 0, top: cq(dot / 2), height: 2, background: theme.line, transform: "translateY(-50%)" }}
        />
        {slide.steps.map((s, i) => (
          <div key={i} className="relative">
            <span
              className="block rounded-full"
              style={{
                width: cq(dot),
                height: cq(dot),
                background: theme.accent,
                boxShadow: `0 0 0 ${cq(0.5)} ${tint(theme.accent, 22)}`,
              }}
            />
            <E path={`steps.${i}.label`} style={{ marginTop: cq(1.8), fontSize: cq(1.25), fontWeight: 700, color: theme.accent }}>
              {s.label}
            </E>
            <Heading theme={theme} as="h3" size={1.95} path={`steps.${i}.title`} style={{ marginTop: cq(0.5) }}>
              {s.title}
            </Heading>
            <Body theme={theme} size={1.35} path={`steps.${i}.body`} style={{ marginTop: cq(0.6) }}>
              {s.body}
            </Body>
          </div>
        ))}
      </div>
    </div>
  );
}

function Quote({ theme, slide, eager }: Ctx & { slide: Extract<Slide, { type: "quote" }> }) {
  const content = (
    <div className="flex flex-col justify-center" style={PAD}>
      <Heading theme={theme} as="p" size={9} style={{ color: theme.accent, lineHeight: 0.8, height: cq(4.5) }}>
        “
      </Heading>
      <Heading theme={theme} as="blockquote" size={3} path="quote" style={{ lineHeight: theme.heading === "hand" ? 1.15 : 1.4 }}>
        {slide.quote}
      </Heading>
      <E path="author" style={{ marginTop: cq(2.4), fontSize: cq(1.6), fontWeight: 700 }}>
        {slide.author}
      </E>
      {slide.role && (
        <Body theme={theme} size={1.35} path="role">
          {slide.role}
        </Body>
      )}
    </div>
  );
  if (!slide.image) return <div className="absolute inset-0 flex">{content}</div>;
  return (
    <div className="absolute inset-0 grid grid-cols-[1.2fr_0.8fr]">
      {content}
      <Photo img={slide.image} eager={eager} style={{ height: "100%" }} />
    </div>
  );
}

function Closing({ theme, slide }: Ctx & { slide: Extract<Slide, { type: "closing" }> }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="absolute rounded-full"
        style={{ width: cq(42), height: cq(42), right: cq(-12), bottom: cq(-16), background: tint(theme.accent, 14) }}
      />
      <div className="relative flex h-full flex-col justify-center" style={{ ...PAD, maxWidth: "82%" }}>
        <Heading theme={theme} as="h2" size={4.6} path="title">
          <Rich theme={theme} text={slide.title} />
        </Heading>
        {slide.subtitle && (
          <Body theme={theme} size={1.8} path="subtitle" style={{ marginTop: cq(1.4) }}>
            {slide.subtitle}
          </Body>
        )}
        {slide.items && (
          <ol className="flex flex-col" style={{ marginTop: cq(2.6), gap: cq(1.3) }}>
            {slide.items.map((item, i) => (
              <li
                key={i}
                className="flex items-start"
                style={{
                  gap: cq(1.4),
                  background: theme.surface,
                  border: `1px solid ${theme.line}`,
                  borderRadius: cq(1),
                  padding: `${cq(1.4)} ${cq(1.8)}`,
                  fontSize: cq(1.55),
                  lineHeight: 1.5,
                }}
              >
                <span style={{ color: theme.accent, fontWeight: 700 }}>{String(i + 1).padStart(2, "0")}</span>
                <E as="span" path={`items.${i}`}>
                  {item}
                </E>
              </li>
            ))}
          </ol>
        )}
        {slide.contact && (
          <div className="flex flex-wrap" style={{ marginTop: cq(2.6), gap: cq(1) }}>
            {slide.contact.map((c, i) => (
              <E
                as="span"
                key={i}
                path={`contact.${i}`}
                className="rounded-full"
                style={{
                  padding: `${cq(0.7)} ${cq(1.6)}`,
                  fontSize: cq(1.35),
                  background: theme.surface,
                  border: `1px solid ${theme.line}`,
                }}
              >
                {c}
              </E>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ public */

export default function SlideView({ slide, theme, eager = false }: { slide: Slide; theme: Theme; /** load photos immediately (above-the-fold slides) */ eager?: boolean }) {
  let content: ReactNode;
  switch (slide.type) {
    case "cover":
      content = <Cover theme={theme} slide={slide} eager={eager} />;
      break;
    case "bullets":
      content = <Bullets theme={theme} slide={slide} eager={eager} />;
      break;
    case "cards":
      content = <Cards theme={theme} slide={slide} />;
      break;
    case "stats":
      content = <Stats theme={theme} slide={slide} />;
      break;
    case "chart":
      content = <Chart theme={theme} slide={slide} />;
      break;
    case "table":
      content = <Table theme={theme} slide={slide} />;
      break;
    case "timeline":
      content = <Timeline theme={theme} slide={slide} />;
      break;
    case "quote":
      content = <Quote theme={theme} slide={slide} eager={eager} />;
      break;
    case "closing":
      content = <Closing theme={theme} slide={slide} />;
      break;
  }

  return (
    <div
      className="@container relative aspect-video w-full select-none overflow-hidden text-left"
      style={{ background: theme.bg, color: theme.fg, wordBreak: "keep-all" }}
    >
      {/* inner wrapper so cqw resolves against the frame (an element can't query its own container) */}
      <div className="absolute inset-0">
        <EditScope edits={slide.edits} theme={theme}>
          {content}
        </EditScope>
      </div>
    </div>
  );
}
