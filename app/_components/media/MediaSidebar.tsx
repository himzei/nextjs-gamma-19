import { SOURCES, SOURCE_IDS } from "@/lib/images-types";
import { NavItem, type Item } from "../Sidebar";
import { HeartIcon, ImageIcon, UploadIcon, VideoIcon } from "../icons";

const items: Item[] = [
  { label: "이미지", Icon: ImageIcon, href: "/media/images", active: true },
  { label: "동영상", Icon: VideoIcon },
  { label: "내 업로드", Icon: UploadIcon },
  { label: "즐겨찾기", Icon: HeartIcon },
];

export default function MediaSidebar() {
  return (
    <aside className="flex w-[372px] shrink-0 flex-col overflow-y-auto border-r border-[#e8ebf1] bg-[#f7f8fa] px-4 pb-6 pt-7 [scrollbar-gutter:stable]">
      <div className="px-2">
        <h2 className="text-[22px] font-bold tracking-tight text-[#1b2240]">미디어</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-[#6b7183]">
          gammas 문서에 넣을 이미지와 영상을 찾아보세요.
        </p>
      </div>

      <ul className="mt-5 flex flex-col gap-0.5">
        {items.map((item) => (
          <NavItem key={item.label} {...item} />
        ))}
      </ul>

      <hr className="my-4 border-[#e3e6ec]" />

      <div className="rounded-xl border border-[#e3e6ec] bg-white p-5">
        <p className="text-[16px] font-semibold text-[#1b2240]">무료 이미지 출처</p>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#6b7183]">
          여기 보이는 이미지는 모두 아래 서비스가 제공하는 무료 사진입니다. 개인·상업적 용도로 사용할 수 있으며,
          사진작가와 출처를 표기해 주시면 좋습니다.
        </p>
        <ul className="mt-4 flex flex-col gap-3">
          {SOURCE_IDS.map((id) => {
            const s = SOURCES[id];
            return (
              <li key={id} className="flex items-center gap-2.5">
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-[15px] font-bold text-white"
                  style={{ backgroundColor: s.color }}
                >
                  {s.label.charAt(0)}
                </span>
                <a
                  href={s.site}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[15px] font-medium text-[#1b2240] hover:underline"
                >
                  {s.label}
                </a>
                <a
                  href={s.license}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto text-[14px] text-[#2d5fd8] hover:underline"
                >
                  라이선스
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
