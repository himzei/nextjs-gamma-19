import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TEMPLATES, getTemplate } from "@/lib/templates/data";
import TemplateViewer from "../../../_components/templates/TemplateViewer";

/** Every template is known at build time, so all detail pages are prerendered. */
export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/templates/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplate(slug);
  return { title: template ? `${template.title} · 템플릿 | Gamma UI 클론` : "템플릿 | Gamma UI 클론" };
}

// params are read inside Suspense so the route's shared shell stays URL-independent
export default function TemplateDetailPage({ params }: PageProps<"/templates/[slug]">) {
  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-[#fbfcfd]">
      <Suspense fallback={null}>
        <Viewer params={params} />
      </Suspense>
    </main>
  );
}

async function Viewer({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) notFound();
  return <TemplateViewer template={template} />;
}
