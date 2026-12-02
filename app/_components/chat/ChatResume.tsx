"use client";

import Link from "next/link";
import { useState } from "react";
import type { SetupRequest } from "@/lib/setup-types";
import { getTemplate } from "@/lib/templates/data";
import { loadChat, newChatId } from "./chat-store";
import ChatSession from "./ChatSession";

/** Browser-only: gives a new chat an id, or loads a saved chat so it continues where it was left. */
export default function ChatResume(props: { id: string } | { request: SetupRequest; templateSlug?: string }) {
  const [start] = useState(() => {
    if ("id" in props) {
      const snap = loadChat(props.id);
      return snap ? { id: props.id, request: snap.request, templateSlug: snap.template, snap } : null;
    }
    return { id: newChatId(), request: props.request, templateSlug: props.templateSlug, snap: null };
  });

  if (!start) {
    return (
      <div className="grid h-dvh place-items-center bg-[#f9fafd] text-[#1b2240]">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-[20px] font-semibold">채팅을 찾을 수 없어요</p>
          <p className="text-[15.5px] text-[#6b7183]">이 브라우저에 저장된 채팅이 아니거나 삭제된 채팅이에요.</p>
          <div className="flex gap-2">
            <Link href="/chats" className="rounded-full border border-[#e4e7ee] bg-white px-5 py-2.5 text-[15.5px] font-medium hover:bg-[#f4f6fa]">
              최근 채팅
            </Link>
            <Link href="/" className="rounded-full bg-[#2b3250] px-5 py-2.5 text-[15.5px] font-medium text-white hover:bg-[#1b2240]">
              새로 만들기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ChatSession
      chatId={start.id}
      request={start.request}
      template={start.templateSlug ? getTemplate(start.templateSlug) : undefined}
      resume={start.snap}
    />
  );
}
