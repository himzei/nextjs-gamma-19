"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FeedbackIcon,
  HomeIcon,
  ImageIcon,
  LayersIcon,
  LogoMark,
  MoreIcon,
  PaletteIcon,
  SettingsIcon,
  UserPlusIcon,
} from "./icons";

const items = [
  { label: "홈", Icon: HomeIcon, href: "/", match: (p: string) => p === "/" || p.startsWith("/chats") },
  { label: "미디어", Icon: ImageIcon, href: "/media/images", match: (p: string) => p.startsWith("/media") },
  { label: "템플릿", Icon: LayersIcon, href: "/templates", match: (p: string) => p.startsWith("/templates") },
  { label: "사용자 지정", Icon: PaletteIcon, href: "#" },
  { label: "설정", Icon: SettingsIcon, href: "#" },
  { label: "더 보기", Icon: MoreIcon, href: "#" },
];

export default function IconRail() {
  const pathname = usePathname();

  return (
    <nav className="flex w-[76px] shrink-0 flex-col items-center border-r border-[#e8ebf1] bg-[#f4f6f9] pb-3 pt-5">
      <Link href="/" aria-label="홈" className="mb-6">
        <LogoMark />
      </Link>

      <ul className="flex flex-col items-center gap-[14px]">
        {items.map(({ label, Icon, href, match }) => {
          const active = match?.(pathname) ?? false;
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="group flex w-[72px] flex-col items-center gap-1.5"
              >
                <span
                  className={`grid size-12 place-items-center rounded-xl transition ${
                    active
                      ? "bg-[#d8e3f6] text-[#1d3f8f]"
                      : "text-[#1b2240] group-hover:bg-[#e6ebf3]"
                  }`}
                >
                  <Icon size={24} />
                </span>
                <span className="whitespace-nowrap text-[13.5px] text-[#1b2240]">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-col items-center gap-5">
        <button aria-label="멤버 초대" className="grid size-10 place-items-center rounded-xl text-[#1b2240] hover:bg-[#e6ebf3]">
          <UserPlusIcon size={24} />
        </button>
        <button aria-label="피드백" className="grid size-10 place-items-center rounded-xl text-[#1b2240] hover:bg-[#e6ebf3]">
          <FeedbackIcon size={24} />
        </button>
        <button aria-label="계정" className="relative">
          <span className="grid size-10 place-items-center rounded-full bg-[#e0603f] text-[14px] font-semibold text-white">
            현W
          </span>
          <span className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full border-2 border-[#f4f6f9] bg-linear-to-br from-[#7fb3d5] to-[#4a7a5c]" />
        </button>
      </div>
    </nav>
  );
}
