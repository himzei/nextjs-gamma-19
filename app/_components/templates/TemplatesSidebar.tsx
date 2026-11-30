import { NavItem, type Item } from "../Sidebar";
import { HeartIcon, LayersIcon, PlusIcon, StackIcon, UsersIcon } from "../icons";

const items: Item[] = [
  { label: "모든 템플릿", Icon: LayersIcon, href: "/templates", active: true },
  { label: "즐겨찾기", Icon: HeartIcon },
  { label: "최근 사용", Icon: StackIcon },
  { label: "팀 템플릿", Icon: UsersIcon },
];

export default function TemplatesSidebar() {
  return (
    <aside className="flex w-[372px] shrink-0 flex-col overflow-y-auto border-r border-[#e8ebf1] bg-[#f7f8fa] px-4 pb-6 pt-7 [scrollbar-gutter:stable]">
      <div className="px-2">
        <h2 className="text-[22px] font-bold tracking-tight text-[#1b2240]">템플릿</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-[#6b7183]">
          검증된 구성으로 빠르게 시작하고, 내용만 바꿔 쓰세요.
        </p>
      </div>

      <ul className="mt-5 flex flex-col gap-0.5">
        {items.map((item) => (
          <NavItem key={item.label} {...item} />
        ))}
      </ul>

      <hr className="my-4 border-[#e3e6ec]" />

      <div className="rounded-xl border border-dashed border-[#d5d9e2] px-5 py-5">
        <p className="text-[16px] font-semibold text-[#1b2240]">나만의 템플릿</p>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#6b7183]">
          자주 쓰는 gammas 문서를 템플릿으로 저장하면 팀원 모두가 같은 구성으로 시작할 수 있어요.
        </p>
        <button className="mt-4 flex h-10 items-center gap-2 rounded-full border border-[#e1e4eb] bg-white px-4 text-[15px] font-semibold text-[#1b2240] transition hover:bg-[#f2f4f8]">
          <PlusIcon size={16} />
          템플릿 만들기
        </button>
      </div>
    </aside>
  );
}
