import Link from "next/link";
import type { ReactNode } from "react";

/* All thumbnails share a 200×150 viewBox and scale to the card width. */
function Thumb({ children, bg }: { children: ReactNode; bg: string }) {
  return (
    <svg viewBox="0 0 200 150" className="block h-full w-full" aria-hidden="true">
      <rect width="200" height="150" fill={bg} />
      {children}
    </svg>
  );
}

const SodiumIon = () => (
  <Thumb bg="#e9edf1">
    {/* lab bench props */}
    <rect x="120" y="14" width="22" height="46" rx="4" fill="#d3d9e0" />
    <rect x="146" y="10" width="18" height="52" rx="4" fill="#c4ccd6" />
    <rect x="168" y="18" width="20" height="44" rx="4" fill="#d9dee5" />
    <circle cx="112" cy="70" r="14" fill="#cfd6df" />
    <circle cx="150" cy="84" r="20" fill="#dde2e8" stroke="#b9c2cd" strokeWidth="2" />
    <path d="M90 30 L130 70" stroke="#7d8896" strokeWidth="3" strokeLinecap="round" />
    <rect x="176" y="70" width="16" height="40" rx="3" fill="#2f6fb8" opacity=".7" />
    {/* title block */}
    <rect x="10" y="62" width="112" height="80" fill="#2335e8" />
    <rect x="13" y="68" width="55" height="13" fill="#f2e30c" />
    <text x="15" y="78.5" fontSize="10" fontWeight="800" fill="#111">Sodium-ion</text>
    <text x="71" y="78.5" fontSize="9.5" fontWeight="800" fill="#fff">cells for</text>
    <text x="15" y="92" fontSize="9.5" fontWeight="800" fill="#fff">daily grid storage</text>
    <g fill="#fff" opacity=".85">
      <rect x="15" y="100" width="92" height="2.6" rx="1" />
      <rect x="15" y="105" width="84" height="2.6" rx="1" />
      <rect x="15" y="110" width="60" height="2.6" rx="1" />
      <rect x="15" y="122" width="70" height="2" rx="1" opacity=".6" />
      <rect x="15" y="127" width="50" height="2" rx="1" opacity=".6" />
    </g>
  </Thumb>
);

const Pollinators = () => (
  <Thumb bg="#2116a6">
    <g fill="none" strokeWidth="1.6">
      {/* flowers */}
      <g stroke="#ffb84d">
        <circle cx="150" cy="30" r="6" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <ellipse key={a} cx="150" cy="18" rx="4" ry="8" transform={`rotate(${a} 150 30)`} />
        ))}
      </g>
      <g stroke="#ff6fd8">
        <circle cx="190" cy="80" r="5" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <ellipse key={a} cx="190" cy="68" rx="5" ry="8" transform={`rotate(${a} 190 80)`} />
        ))}
        <path d="M120 150 C125 120 140 110 160 100" />
        <path d="M140 132 c10 -6 18 -4 22 2" />
      </g>
      <g stroke="#5ee0ff">
        <circle cx="185" cy="135" r="9" />
        <path d="M100 0 C110 20 105 40 120 55" />
        <ellipse cx="115" cy="50" rx="5" ry="10" transform="rotate(-30 115 50)" />
      </g>
      {/* bee */}
      <g stroke="#ffe066">
        <ellipse cx="158" cy="98" rx="11" ry="8" />
        <path d="M152 91 v14 M158 90 v16 M164 91 v14" />
        <ellipse cx="152" cy="84" rx="7" ry="5" transform="rotate(-30 152 84)" />
        <ellipse cx="164" cy="84" rx="7" ry="5" transform="rotate(30 164 84)" />
      </g>
    </g>
    <text x="10" y="80" fontSize="12.5" fontWeight="800" fill="#fff">The secret life</text>
    <text x="10" y="95" fontSize="12.5" fontWeight="800" fill="#fff">
      of <tspan fill="#ffc94d">pollinators</tspan>
    </text>
    <rect x="10" y="104" width="64" height="2.4" rx="1" fill="#fff" opacity=".7" />
    <rect x="10" y="114" width="80" height="2" rx="1" fill="#fff" opacity=".45" />
  </Thumb>
);

const Pottery = () => (
  <Thumb bg="#1e3a2c">
    <text x="12" y="28" fontSize="14" fill="#f3ead8" fontStyle="italic" fontFamily="cursive">
      같이 빚어요
    </text>
    {/* line-art potter */}
    <g fill="none" stroke="#e9dfc8" strokeWidth="1.3" strokeLinecap="round">
      <circle cx="150" cy="38" r="9" />
      <path d="M142 48 C130 70 132 96 140 120 M158 48 C172 66 176 94 168 122" />
      <path d="M140 62 L118 78 L124 86 M162 64 L182 54" />
      <path d="M136 120 h40 M120 132 h70" />
      <path d="M150 48 v80" strokeDasharray="2 4" />
      <ellipse cx="185" cy="50" rx="9" ry="5" />
    </g>
    <text x="12" y="104" fontSize="10" fontWeight="800" fill="#f3ead8">평범 마당</text>
    <text x="12" y="118" fontSize="10" fontWeight="800" fill="#f3ead8">도예공방 공방</text>
    <rect x="12" y="126" width="60" height="2" rx="1" fill="#f3ead8" opacity=".5" />
  </Thumb>
);

const Operations = () => (
  <Thumb bg="#1a2430">
    <defs>
      <linearGradient id="ops" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a6070" />
        <stop offset="1" stopColor="#0f161e" />
      </linearGradient>
    </defs>
    <rect width="200" height="150" fill="url(#ops)" />
    {/* factory beams & machines */}
    <g stroke="#7f95a3" strokeWidth="2" opacity=".6">
      <path d="M0 18 L200 6 M0 36 L200 28 M40 0 L30 60 M110 0 L104 60 M170 0 L166 60" />
    </g>
    <rect x="60" y="60" width="140" height="40" fill="#2a3a46" />
    <rect x="70" y="70" width="40" height="22" fill="#5d7584" />
    <rect x="120" y="66" width="60" height="30" fill="#40525e" />
    {/* worker */}
    <circle cx="150" cy="58" r="6" fill="#2b2f36" />
    <path d="M140 66 h20 l4 34 h-28 z" fill="#c56c2c" />
    <rect x="0" y="100" width="200" height="50" fill="#0d1319" opacity=".8" />
    <rect x="12" y="100" width="3" height="20" fill="#e9eef2" />
    <text x="20" y="111" fontSize="11" fontWeight="800" fill="#fff">3분기 운영 실적</text>
    <text x="20" y="125" fontSize="11" fontWeight="800" fill="#fff">점검</text>
    <rect x="20" y="133" width="74" height="2" rx="1" fill="#fff" opacity=".5" />
  </Thumb>
);

const Depreciation = () => (
  <Thumb bg="#ffffff">
    <rect width="44" height="150" fill="#1c5e3c" />
    <rect x="6" y="10" width="20" height="2" fill="#a7d1b8" />
    <rect x="6" y="16" width="30" height="2" fill="#a7d1b8" opacity=".6" />
    <text x="52" y="20" fontSize="9" fill="#1b2240" fontFamily="Georgia, serif">
      Depreciation: three
    </text>
    <text x="52" y="31" fontSize="9" fill="#1b2240" fontFamily="Georgia, serif">
      methods, one truck
    </text>
    <rect x="52" y="37" width="110" height="1.6" fill="#9aa1b1" />
    <rect x="52" y="41" width="90" height="1.6" fill="#9aa1b1" />
    {/* truck */}
    <g>
      <rect x="96" y="72" width="66" height="44" rx="3" fill="#3c8b4f" />
      <path d="M162 84 h18 l12 14 v18 h-30 z" fill="#2f7341" />
      <rect x="168" y="88" width="12" height="9" fill="#cfe8f4" />
      <rect x="102" y="78" width="40" height="10" rx="1" fill="#e5f2e8" opacity=".9" />
      <circle cx="112" cy="118" r="8" fill="#1d2430" />
      <circle cx="112" cy="118" r="3.5" fill="#c9cfd8" />
      <circle cx="174" cy="118" r="8" fill="#1d2430" />
      <circle cx="174" cy="118" r="3.5" fill="#c9cfd8" />
    </g>
    <rect x="44" y="128" width="156" height="22" fill="#eef1f0" />
  </Thumb>
);

const GamePlan = () => (
  <Thumb bg="#e7e6e1">
    <text x="12" y="8" fontSize="4" fill="#7a7a72" letterSpacing=".8">
      MAPLE CREST BADGERS
    </text>
    <text
      x="100"
      y="32"
      textAnchor="middle"
      fontSize="23"
      fontWeight="900"
      fill="#2f6a2b"
      stroke="#e7c44a"
      strokeWidth=".8"
      fontFamily="Impact, Arial Black, sans-serif"
    >
      GAME PLAN
    </text>
    {/* mascot */}
    <g>
      <ellipse cx="96" cy="100" rx="28" ry="30" fill="#2f6a2b" />
      <circle cx="96" cy="66" r="18" fill="#f1f1ec" stroke="#222" strokeWidth="1.5" />
      <path d="M80 60 q16 -10 32 0 v6 h-32 z" fill="#2a2a2a" />
      <circle cx="90" cy="68" r="2.4" fill="#222" />
      <circle cx="102" cy="68" r="2.4" fill="#222" />
      <path d="M90 76 q6 5 12 0" stroke="#222" strokeWidth="1.4" fill="none" />
      <text x="96" y="110" textAnchor="middle" fontSize="16" fontWeight="900" fill="#f4d34a">
        M
      </text>
      <ellipse cx="62" cy="96" rx="8" ry="10" fill="#f1f1ec" stroke="#222" />
      <ellipse cx="130" cy="96" rx="8" ry="10" fill="#f1f1ec" stroke="#222" />
    </g>
    <path d="M140 50 l12 12 M152 50 l-12 12" stroke="#9a9a90" strokeWidth="1.6" />
    <circle cx="160" cy="98" r="5" fill="none" stroke="#9a9a90" strokeWidth="1.4" />
    <text x="12" y="138" fontSize="6" fill="#2f2f2a" fontWeight="700">
      Fractions on the field
    </text>
  </Thumb>
);

const templates = [
  { title: "나트륨 이온 배터리 연구 제안", slug: "sodium-ion-grid-storage", Art: SodiumIon },
  { title: "수분 매개자의 비밀스러운 삶", slug: "secret-life-of-pollinators", Art: Pollinators },
  { title: "같이 빚어요 · 도예 공방 소개", slug: "clay-studio-intro", Art: Pottery },
  { title: "3분기 운영 실적 점검", slug: "q3-operations-review", Art: Operations },
  { title: "감가상각: 세 가지 방법", slug: "depreciation-three-methods", Art: Depreciation },
  { title: "게임 플랜 · 분수 수업", slug: "fractions-game-plan", Art: GamePlan },
];

export default function TemplateGallery() {
  return (
    <section className="mt-10 px-7 pb-16">
      <h2 className="text-center text-[18px] font-semibold text-[#1b2240]">추천 템플릿</h2>
      <ul className="mt-6 grid grid-cols-2 gap-[15px] md:grid-cols-3 xl:grid-cols-6">
        {templates.map(({ title, slug, Art }) => (
          <li key={title}>
            <Link href={`/create/${slug}`} className="group block">
              <div className="aspect-[4/3] overflow-hidden rounded-lg border border-[#e4e7ee] bg-white shadow-[0_1px_2px_rgba(20,30,60,0.06)] transition group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_20px_rgba(20,30,60,0.12)]">
                <Art />
              </div>
              <p className="mt-2.5 truncate text-[14px] text-[#4b5163]">{title}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
