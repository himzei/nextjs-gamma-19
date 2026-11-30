import IconRail from "../_components/IconRail";
import PromoBanner from "../_components/PromoBanner";

/** Shared shell: promo banner on top, icon rail on the left, page content to the right. */
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <PromoBanner />

      <div className="flex min-h-0 flex-1">
        <IconRail />
        {children}
      </div>

      <button
        aria-label="도움말"
        className="fixed bottom-5 right-6 z-30 grid size-12 place-items-center rounded-full border border-[#e4e7ee] bg-white text-[22px] text-[#1b2240] shadow-[0_4px_14px_rgba(20,30,60,0.15)] transition hover:bg-[#f4f6fa]"
      >
        ?
      </button>
    </div>
  );
}
