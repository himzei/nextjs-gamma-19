import { PlusIcon, SparkleIcon, SparklesIcon } from "./icons";

const pill =
  "flex h-[46px] items-center gap-2.5 rounded-full border border-[#e4e7ee] bg-white px-5 text-[17px] font-semibold text-[#1b2240] transition hover:bg-[#f4f6fa]";

export default function TopBar() {
  return (
    <div className="flex items-center gap-3 px-7 pt-[30px]">
      <button className={pill}>
        <SparkleIcon size={16} />
        더 많은 AI 사용을 위해 업그레이드
      </button>

      <div className="ml-auto flex items-center gap-3">
        <button className="mr-4 px-2 text-[17px] font-semibold text-[#1b2240] hover:underline">
          기존 생성기 사용
        </button>
        <button className={pill}>
          <PlusIcon size={18} strokeWidth={2.2} />
          처음부터 새로 만들기
        </button>
        <button className={pill} aria-label="크레딧 101">
          <SparklesIcon size={20} />
          101
        </button>
      </div>
    </div>
  );
}
