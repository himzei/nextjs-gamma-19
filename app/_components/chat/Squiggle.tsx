import { useId } from "react";

/** Blue "working" wave: a sine path slides inside a mask while the gradient fill stays put. */
export default function Squiggle({ width = 130 }: { width?: number }) {
  const id = useId();
  // quadratic "t" segments repeat the same half-wave → period 20px; extra length covers the slide
  const d = `M0 12 q5 -9 10 0${" t10 0".repeat(Math.ceil(width / 10) + 2)}`;
  return (
    <svg width={width} height="24" viewBox={`0 0 ${width} 24`} aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" x2="1">
          <stop offset="0" stopColor="#7fb6fb" />
          <stop offset="1" stopColor="#1d4fd8" />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <g className="squiggle-move">
            <path d={d} fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        </mask>
      </defs>
      <rect width={width} height="24" fill={`url(#${id}-fill)`} mask={`url(#${id}-mask)`} />
    </svg>
  );
}
