/** Tilted card with a mountain-at-dusk scene and a lone hiker. */
export default function HeroIllustration() {
  return (
    <div className="[perspective:600px]">
      <svg
        width="118"
        height="95"
        viewBox="0 0 142 114"
        className="drop-shadow-[0_8px_14px_rgba(40,50,110,0.25)] [transform:rotateY(-14deg)_rotateX(4deg)]"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="card">
            <path d="M4 2 L138 8 Q141 8 141 11 L140 106 Q140 109 137 109 L5 112 Q2 112 2 109 L1 5 Q1 2 4 2 Z" />
          </clipPath>
          <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b74c9" />
            <stop offset="0.45" stopColor="#b58fd0" />
            <stop offset="0.75" stopColor="#f2a9b8" />
            <stop offset="1" stopColor="#f8cfc0" />
          </linearGradient>
          <linearGradient id="peak" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd5c4" />
            <stop offset="0.5" stopColor="#e88aa6" />
            <stop offset="1" stopColor="#6f5fb3" />
          </linearGradient>
          <linearGradient id="ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3550a8" />
            <stop offset="1" stopColor="#24337a" />
          </linearGradient>
          <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c9d6f3" />
            <stop offset="1" stopColor="#f4f7ff" />
          </linearGradient>
        </defs>

        <g clipPath="url(#card)">
          <rect width="142" height="114" fill="url(#hero-sky)" />
          {/* far peak lit by sunset */}
          <path d="M14 70 L58 22 L72 34 L86 18 L130 66 L130 80 L14 80 Z" fill="url(#peak)" />
          <path d="M58 22 L66 44 L60 52 L72 34 Z" fill="#5a4fa5" opacity=".55" />
          <path d="M86 18 L96 40 L90 46 L104 50 Z" fill="#5a4fa5" opacity=".5" />
          {/* mid ridges */}
          <path d="M0 74 L22 56 L40 70 L60 52 L82 72 L104 54 L142 78 L142 90 L0 90 Z" fill="url(#ridge)" />
          <path d="M0 82 L30 70 L56 84 L90 72 L120 86 L142 80 L142 96 L0 96 Z" fill="#2a3a86" />
          {/* snowfield */}
          <path d="M0 92 Q40 84 72 90 T142 88 L142 114 L0 114 Z" fill="url(#snow)" />
          <path d="M8 104 Q50 96 92 102 T142 100" stroke="#b5c4ea" strokeWidth="1" fill="none" />
          {/* hiker */}
          <g fill="#151b3a">
            <circle cx="73" cy="82.5" r="1.6" />
            <path d="M71.6 84.5 h2.8 l.5 6 h-1.1 l-.4 5 h-.9 l-.2-4.5 -.2 4.5 h-.9 l-.4-5 h-1.1 z" />
          </g>
          <ellipse cx="73.5" cy="96" rx="4" ry=".9" fill="#7d8ec4" opacity=".6" />
        </g>
      </svg>
    </div>
  );
}
