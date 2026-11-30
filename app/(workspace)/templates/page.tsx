import type { Metadata } from "next";
import { TEMPLATES, TEMPLATE_CATEGORIES } from "@/lib/templates/data";
import TemplatesBrowser from "../../_components/templates/TemplatesBrowser";
import TemplatesSidebar from "../../_components/templates/TemplatesSidebar";
import { PlusIcon, SparkleIcon } from "../../_components/icons";

export const metadata: Metadata = {
  title: "템플릿 | Gamma UI 클론",
};

const pill =
  "flex h-[46px] items-center gap-2.5 rounded-full border border-[#e4e7ee] bg-white px-5 text-[16px] font-semibold text-[#1b2240] transition hover:bg-[#f4f6fa]";

export default function TemplatesPage() {
  return (
    <>
      <TemplatesSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto bg-[#fbfcfd]">
        <div className="mx-auto max-w-[1600px] px-8 pb-16 pt-[30px]">
          <header className="flex items-center gap-3">
            <div>
              <h1 className="text-[30px] font-bold tracking-[-0.02em] text-[#1b2240]">템플릿</h1>
              <p className="mt-0.5 text-[15px] text-[#6b7183]">
                템플릿을 골라 미리 보고, 그대로 발표하거나 내 내용으로 바꿔 보세요.
              </p>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <button className={pill}>
                <PlusIcon size={18} />
                빈 문서로 시작
              </button>
              <button className={pill}>
                <SparkleIcon size={16} />
                AI로 템플릿 만들기
              </button>
            </div>
          </header>

          <div className="mt-7">
            <TemplatesBrowser templates={TEMPLATES} categories={TEMPLATE_CATEGORIES} />
          </div>
        </div>
      </main>
    </>
  );
}
