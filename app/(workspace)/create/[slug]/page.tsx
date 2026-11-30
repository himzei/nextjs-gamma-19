import { Suspense } from "react";
import { notFound } from "next/navigation";
import TemplateComposer from "@/app/_components/create/TemplateComposer";
import { getTemplate, TEMPLATES } from "@/lib/templates/data";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/create/[slug]">) {
  const { slug } = await params;
  const template = getTemplate(slug);
  return { title: template ? `${template.title} 템플릿으로 만들기 | Gamma UI 클론` : "템플릿을 찾을 수 없음" };
}

// params are read inside Suspense so the route's shared shell stays URL-independent
export default function CreateFromTemplatePage({ params }: PageProps<"/create/[slug]">) {
  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-[#fbfcfd]">
      <Suspense fallback={null}>
        <Composer params={params} />
      </Suspense>
    </main>
  );
}

async function Composer({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) notFound();
  return <TemplateComposer template={template} />;
}
