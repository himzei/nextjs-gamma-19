import {
  ChatIcon,
  ChevronDownIcon,
  CodeIcon,
  FolderIcon,
  GlobeIcon,
  PlusIcon,
  SearchIcon,
  StackIcon,
  UsersIcon,
} from "./icons";
import Link from "next/link";
import type { ComponentType } from "react";

export type Item = {
  label: string;
  Icon: ComponentType<{ size?: number }>;
  hint?: string;
  active?: boolean;
  href?: string;
};

const primary: Item[] = [
  { label: "생성하기", Icon: PlusIcon, href: "/" },
  { label: "최근 채팅", Icon: ChatIcon, href: "/chats" },
  { label: "최근 gammas 문서", Icon: StackIcon },
];

const secondary: Item[] = [
  { label: "검색", Icon: SearchIcon, hint: "Ctrl+K" },
  { label: "모두", Icon: StackIcon },
  { label: "나와 공유됨", Icon: UsersIcon },
  { label: "사이트", Icon: GlobeIcon },
  { label: "API 생성됨", Icon: CodeIcon },
];

export function NavItem({ label, Icon, hint, active, href = "#" }: Item) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex h-11 items-center gap-3 rounded-lg px-4 text-[17px] text-[#1b2240] transition ${
          active ? "bg-[#dce5f5]" : "hover:bg-[#eaeef5]"
        }`}
      >
        <Icon size={20} />
        <span>{label}</span>
        {hint && <span className="text-[#8a90a2]">{hint}</span>}
      </Link>
    </li>
  );
}

/** `active`: label of the highlighted item (the home page highlights "생성하기"). */
export default function Sidebar({ active = "생성하기" }: { active?: string }) {
  return (
    <aside className="flex w-[372px] shrink-0 flex-col overflow-y-auto border-r border-[#e8ebf1] bg-[#f7f8fa] px-4 pb-6 pt-6 [scrollbar-gutter:stable]">
      {/* workspace switcher */}
      <button className="mb-4 flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-[#eef1f6]">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e0603f] text-[16px] font-semibold text-white">
          현W
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[17px] text-[#1b2240]">현일 조&apos;s Workspace</span>
          <span className="text-[15px] text-[#8a90a2]">Free</span>
        </span>
        <ChevronDownIcon size={18} className="ml-2 text-[#1b2240]" />
      </button>

      <ul className="flex flex-col gap-0.5">
        {primary.map((item) => (
          <NavItem key={item.label} {...item} active={item.label === active} />
        ))}
      </ul>

      <hr className="my-3.5 border-[#e3e6ec]" />

      <ul className="flex flex-col gap-0.5">
        {secondary.map((item) => (
          <NavItem key={item.label} {...item} />
        ))}
      </ul>

      <hr className="my-3.5 border-[#e3e6ec]" />

      {/* folders */}
      <div className="flex items-center justify-between px-2 py-2">
        <span className="text-[15px] text-[#1b2240]">폴더</span>
        <div className="flex items-center gap-3">
          <a href="#" className="text-[15px] text-[#1b2240] hover:underline">
            모두 보기
          </a>
          <button aria-label="폴더 추가" className="text-[#1b2240]">
            <PlusIcon size={18} />
          </button>
        </div>
      </div>

      <div className="mt-2 rounded-xl border border-dashed border-[#d5d9e2] px-6 py-5">
        <div className="flex flex-col gap-4 text-[#c9ced8]">
          <div className="flex items-center gap-3">
            <FolderIcon size={20} />
            <span className="h-2.5 w-[200px] rounded-full bg-[#e2e5eb]" />
          </div>
          <div className="flex items-center gap-3">
            <FolderIcon size={20} />
            <span className="h-2.5 w-[140px] rounded-full bg-[#e2e5eb]" />
          </div>
        </div>
        <p className="mt-6 text-[16px] leading-relaxed text-[#6b7183]">
          관련된 gammas 문서를 묶어서 모두 한 번에 공유해 보세요.
        </p>
        <a href="#" className="mt-2 inline-block text-[16px] text-[#2d5fd8] hover:underline">
          폴더 생성하기
        </a>
      </div>
    </aside>
  );
}
