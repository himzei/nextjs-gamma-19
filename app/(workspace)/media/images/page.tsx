import type { Metadata } from "next";
import { Suspense } from "react";
import { configuredSources, searchImages } from "@/lib/images";
import { CATEGORIES, SOURCES, SOURCE_IDS, parseFilter, type PhotoPage, type Source } from "@/lib/images-types";
import MediaSearch from "../../../_components/media/MediaSearch";
import MediaSidebar from "../../../_components/media/MediaSidebar";
import PhotoGallery from "../../../_components/media/PhotoGallery";
import { SparkleIcon, UploadIcon } from "../../../_components/icons";

export const metadata: Metadata = {
  title: "이미지 · 미디어 | Gamma UI 클론",
};

const pill =
  "flex h-[46px] items-center gap-2.5 rounded-full border border-[#e4e7ee] bg-white px-5 text-[16px] font-semibold text-[#1b2240] transition hover:bg-[#f4f6fa]";

export default function MediaImagesPage({ searchParams }: PageProps<"/media/images">) {
  return (
    <>
      <MediaSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto bg-[#fbfcfd]">
        <div className="mx-auto max-w-[1600px] px-8 pb-16 pt-[30px]">
          <header className="flex items-center gap-3">
            <div>
              <h1 className="text-[30px] font-bold tracking-[-0.02em] text-[#1b2240]">이미지</h1>
              <p className="mt-0.5 text-[15px] text-[#6b7183]">
                고품질 무료 이미지를 검색하고 gammas 문서에 활용하세요.
              </p>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <button className={pill}>
                <UploadIcon size={18} />
                업로드
              </button>
              <button className={pill}>
                <SparkleIcon size={16} />
                AI 이미지 생성
              </button>
            </div>
          </header>

          <div className="mt-7">
            <Suspense fallback={<GallerySkeleton />}>
              <Results searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/media/images">, "searchParams">) {
  const { q, source } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().slice(0, 100);
  const filter = parseFilter(source);

  const category = CATEGORIES.find((c) => c.query === query);
  const heading = category ? (query ? `${category.label} 이미지` : "추천 무료 이미지") : `"${query}" 검색 결과`;

  const configured = configuredSources();
  const missing = SOURCE_IDS.filter((s) => !configured.includes(s));
  const sources = filter === "all" ? configured : configured.filter((s) => s === filter);

  let data: PhotoPage | null = null;
  let failed = false;
  if (sources.length > 0) {
    try {
      data = await searchImages(query, 1, sources);
    } catch {
      failed = true;
    }
  }

  // which providers' credit to show next to the heading
  const credited = filter === "all" ? SOURCE_IDS : [filter];

  return (
    <>
      <MediaSearch query={query} filter={filter} />

      <div className="mb-4 mt-8 flex items-end justify-between gap-4">
        <h2 className="text-[19px] font-semibold text-[#1b2240]">
          {heading}
          {data && query && (
            <span className="ml-2 text-[15px] font-normal text-[#8a90a2]">
              {data.totalResults.toLocaleString()}장
            </span>
          )}
        </h2>
        <p className="text-[14px] text-[#6b7183]">
          Photos provided by{" "}
          {credited.map((s, i) => (
            <span key={s}>
              {i > 0 && " · "}
              <a href={SOURCES[s].site} target="_blank" rel="noopener noreferrer" className="hover:text-[#1b2240] hover:underline">
                {SOURCES[s].label}
              </a>
            </span>
          ))}
        </p>
      </div>

      {/* A missing key only blocks the page when nothing else can be shown. */}
      {sources.length === 0 ? (
        <MissingKeys sources={filter === "all" ? missing : [filter]} />
      ) : (
        missing.length > 0 &&
        filter === "all" && (
          <p className="mb-4 text-[14px] text-[#8a90a2]">
            {missing.map((s) => SOURCES[s].label).join(", ")} 이미지는 API 키가 설정되지 않아 제외되었습니다.
          </p>
        )
      )}

      {data && data.failed.length > 0 && (
        <p className="mb-4 text-[14px] text-[#b45309]">
          {data.failed.map((s) => SOURCES[s].label).join(", ")}에서 이미지를 불러오지 못해 제외했습니다.
        </p>
      )}

      {failed && (
        <Notice title="이미지를 불러오지 못했습니다">
          이미지 API 요청이 모두 실패했습니다. API 키가 올바른지, 요청 한도(Pexels 시간당 200회, Pixabay 분당 100회)를
          넘지 않았는지 확인해 주세요.
        </Notice>
      )}

      {data && <PhotoGallery key={`${filter}:${query}`} initial={data} query={query} />}
    </>
  );
}

const KEY_PAGES: Record<Source, string> = {
  pexels: "https://www.pexels.com/api/",
  pixabay: "https://pixabay.com/api/docs/",
};

function MissingKeys({ sources }: { sources: Source[] }) {
  const names = sources.map((s) => SOURCES[s].label).join(" / ");
  return (
    <Notice title={`${names} API 키가 필요합니다`}>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        <li>
          {sources.map((s, i) => (
            <span key={s}>
              {i > 0 && ", "}
              <a href={KEY_PAGES[s]} target="_blank" rel="noopener noreferrer" className="text-[#2d5fd8] hover:underline">
                {KEY_PAGES[s].replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </a>
            </span>
          ))}
          에서 무료 API 키를 발급받으세요.
        </li>
        <li>
          프로젝트 루트의 <code className="rounded bg-[#eef1f6] px-1.5 py-0.5">.env.local</code> 파일에 다음을 추가하세요.
          <pre className="mt-2 rounded-lg bg-[#eef1f6] px-4 py-3 text-[14px] text-[#1b2240]">
            {sources.map((s) => `${SOURCES[s].envKey}=발급받은_키`).join("\n")}
          </pre>
        </li>
        <li>개발 서버를 다시 시작하세요.</li>
      </ol>
    </Notice>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#d5d9e2] bg-white px-7 py-6 text-[15px] leading-relaxed text-[#4b5163]">
      <p className="mb-2 text-[17px] font-semibold text-[#1b2240]">{title}</p>
      {children}
    </div>
  );
}

const SKELETON_HEIGHTS = [220, 300, 180, 260, 340, 200, 280, 240, 190, 320, 230, 270];

function GallerySkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-14 rounded-2xl border border-[#e4e7ee] bg-white" />
      <div className="mt-4 flex gap-2">
        {CATEGORIES.map((c) => (
          <div key={c.label} className="h-9 w-16 rounded-full bg-[#eceff4]" />
        ))}
      </div>
      <div className="mb-4 mt-8 h-6 w-40 rounded bg-[#eceff4]" />
      <div className="grid grid-cols-2 gap-4 min-[1100px]:grid-cols-3 min-[1400px]:grid-cols-4">
        {[0, 1, 2, 3].map((col) => (
          <div key={col} className="flex flex-col gap-4">
            {SKELETON_HEIGHTS.slice(col * 3, col * 3 + 3).map((h, i) => (
              <div key={i} className="rounded-xl bg-[#eceff4]" style={{ height: h }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
