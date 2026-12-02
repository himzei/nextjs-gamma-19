import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ChatLoader from "@/app/_components/chat/ChatLoader";
import { LANGUAGES, type SetupRequest } from "@/lib/setup-types";
import { getTemplate } from "@/lib/templates/data";

export const metadata: Metadata = { title: "채팅 | Gamma UI 클론" };

/**
 * /chat?q=<topic>&template=<slug>&format=&cards=&lang= — starts a new agent chat.
 * /chat?id=<chat id> — reopens a saved chat (see "최근 채팅") where it was left.
 */
export default function ChatPage({ searchParams }: PageProps<"/chat">) {
  return (
    <Suspense fallback={null}>
      <Session searchParams={searchParams} />
    </Suspense>
  );
}

async function Session({ searchParams }: { searchParams: PageProps<"/chat">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

  const id = one(sp.id)?.slice(0, 64);
  if (id) return <ChatLoader key={id} id={id} />;

  const prompt = one(sp.q);
  if (!prompt) redirect("/");

  const template = one(sp.template) ? getTemplate(one(sp.template)!) : undefined;
  const cards = Number(one(sp.cards));
  const request: SetupRequest = {
    prompt: prompt.slice(0, 2000),
    template: template?.slug,
    format: one(sp.format),
    cards: Number.isInteger(cards) && cards > 0 ? cards : undefined,
    language: LANGUAGES.find((l) => l === one(sp.lang)) ?? "한국어",
  };

  return <ChatLoader key={JSON.stringify(request)} request={request} templateSlug={template?.slug} />;
}
