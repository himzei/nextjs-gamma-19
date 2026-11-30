import HeroIllustration from "../_components/HeroIllustration";
import PromptBox from "../_components/PromptBox";
import Sidebar from "../_components/Sidebar";
import TemplateGallery from "../_components/TemplateGallery";
import TopBar from "../_components/TopBar";

export default function Home() {
  return (
    <>
      <Sidebar />

      <main className="min-w-0 flex-1 overflow-y-auto bg-[#fbfcfd]">
        <TopBar />

        <section className="flex flex-col items-center px-7 pt-[90px]">
          <HeroIllustration />
          <h1 className="mt-6 text-center text-[40px] font-bold tracking-[-0.02em] text-[#1b2240]">
            평범한 메모도 눈부시게
          </h1>
          <div className="mt-8 w-full">
            <PromptBox />
          </div>
        </section>

        <TemplateGallery />
      </main>
    </>
  );
}
