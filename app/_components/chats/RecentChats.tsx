"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  deleteChat,
  getChats,
  getClock,
  getServerChats,
  getServerClock,
  setArchived,
  subscribeChats,
  subscribeClock,
  timeAgo,
  type ChatMeta,
} from "../chat/chat-store";
import { ChatIcon, CloseIcon, MoreIcon, SearchIcon, SparklesIcon } from "../icons";

type Tab = "active" | "archived";

const STAGE: Record<ChatMeta["stage"], string> = { setup: "설정", plan: "플랜", deck: "프레젠테이션" };

/** "최근 채팅": every chat saved in this browser, newest first; a row reopens the chat where it was left. */
export default function RecentChats() {
  const chats = useSyncExternalStore(subscribeChats, getChats, getServerChats);
  const [tab, setTab] = useState<Tab>("active");
  const [query, setQuery] = useState<string | null>(null);
  // 0 while rendering on the server / hydrating: the list lives in this browser, so wait for it
  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);

  const q = query?.trim().toLowerCase() ?? "";
  const shown = chats.filter((c) => (tab === "archived" ? c.archived : !c.archived) && (!q || c.title.toLowerCase().includes(q)));

  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-white">
      <div className="mx-auto max-w-[1440px] px-11 pb-16 pt-[34px]">
        <header className="flex h-[52px] items-center gap-3 text-[#1b2240]">
          <ChatIcon size={24} />
          <h1 className="text-[24px] font-bold">채팅</h1>
          <div className="ml-auto flex items-center gap-3">
            {query !== null && (
              <label className="flex h-[46px] w-[300px] items-center gap-2 rounded-full border border-[#dfe3ea] bg-white px-4 focus-within:border-[#8fa5e8]">
                <SearchIcon size={18} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setQuery(null)}
                  placeholder="채팅 검색"
                  className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#9aa0b0]"
                />
                <button onClick={() => setQuery(null)} aria-label="검색 닫기" className="text-[#6b7183] hover:text-[#1b2240]">
                  <CloseIcon size={16} />
                </button>
              </label>
            )}
            <span
              aria-label="크레딧 101"
              className="flex h-[46px] items-center gap-2 rounded-full border border-[#e4e7ee] bg-white px-5 text-[17px] font-semibold"
            >
              <SparklesIcon size={20} />
              101
            </span>
            {query === null && (
              <button onClick={() => setQuery("")} aria-label="채팅 검색" className="grid size-11 place-items-center rounded-full hover:bg-[#f1f3f7]">
                <SearchIcon size={22} />
              </button>
            )}
          </div>
        </header>

        <div role="tablist" className="mt-8 flex gap-3">
          <TabButton on={tab === "active"} onClick={() => setTab("active")} icon={<ChatIcon size={19} />}>
            활성화
          </TabButton>
          <TabButton on={tab === "archived"} onClick={() => setTab("archived")} icon={<ArchiveIcon />}>
            보관됨
          </TabButton>
        </div>

        {now === 0 ? null : shown.length > 0 ? (
          <ul className="mt-6">
            {shown.map((c) => (
              <ChatRow key={c.id} chat={c} now={now} />
            ))}
          </ul>
        ) : (
          <Empty tab={tab} searching={Boolean(q)} />
        )}
      </div>
    </main>
  );
}

function TabButton({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={on}
      onClick={onClick}
      className={`flex h-[52px] items-center gap-2.5 rounded-xl px-6 text-[18px] font-semibold transition ${
        on ? "bg-[#dce5f5] text-[#1b2240]" : "text-[#2b3250] hover:bg-[#f1f3f7]"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function ChatRow({ chat, now }: { chat: ChatMeta; now: number }) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [menu]);

  const updated = new Date(chat.updatedAt);
  return (
    <li className="group relative border-b border-[#eceef3]">
      <Link
        href={`/chat?id=${encodeURIComponent(chat.id)}`}
        className="flex h-[93px] items-center gap-4 rounded-lg px-7 pr-[160px] text-[#1b2240] transition hover:bg-[#f6f8fb]"
      >
        <ChatIcon size={24} className="shrink-0 text-[#4b5163]" />
        <span className="min-w-0 truncate text-[19px] font-semibold">{chat.title}</span>
        <span className="shrink-0 rounded-full bg-[#f1f3f7] px-2.5 py-0.5 text-[13px] text-[#6b7183] opacity-0 transition group-hover:opacity-100">
          {STAGE[chat.stage]}
        </span>
      </Link>
      <div ref={ref} className="absolute right-5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        <time dateTime={updated.toISOString()} title={updated.toLocaleString("ko-KR")} className="text-[17px] text-[#4b5163]">
          {timeAgo(chat.updatedAt, now)}
        </time>
        <button
          onClick={() => setMenu((m) => !m)}
          aria-label={`${chat.title} 메뉴`}
          aria-expanded={menu}
          className={`grid size-9 place-items-center rounded-full text-[#4b5163] transition hover:bg-[#e9ecf2] focus:opacity-100 ${
            menu ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <MoreIcon size={20} />
        </button>
        {menu && (
          <div
            role="menu"
            className="absolute right-0 top-11 z-20 w-40 overflow-hidden rounded-xl border border-[#e4e7ee] bg-white py-1.5 shadow-[0_10px_30px_rgba(20,30,60,0.14)]"
          >
            <button
              role="menuitem"
              onClick={() => {
                setArchived(chat.id, !chat.archived);
                setMenu(false);
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[15.5px] hover:bg-[#f4f6fa]"
            >
              <ArchiveIcon size={17} />
              {chat.archived ? "보관 해제" : "보관하기"}
            </button>
            <button
              role="menuitem"
              onClick={() => {
                if (confirm(`"${chat.title}" 채팅을 삭제할까요? 만든 개요와 슬라이드도 함께 지워져요.`)) deleteChat(chat.id);
                setMenu(false);
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[15.5px] text-[#c0392b] hover:bg-[#fff4f2]"
            >
              <CloseIcon size={17} />
              삭제
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function Empty({ tab, searching }: { tab: Tab; searching: boolean }) {
  return (
    <div className="mt-24 flex flex-col items-center gap-3 text-center text-[#6b7183]">
      <ChatIcon size={36} className="text-[#c3c8d3]" />
      <p className="text-[18px] font-semibold text-[#2b3250]">
        {searching ? "검색 결과가 없어요" : tab === "archived" ? "보관된 채팅이 없어요" : "아직 채팅이 없어요"}
      </p>
      {!searching && tab === "active" && (
        <>
          <p className="text-[15.5px]">홈에서 주제를 입력해 만든 작업이 여기에 쌓여요.</p>
          <Link href="/" className="mt-2 rounded-full bg-[#2b3250] px-5 py-2.5 text-[15.5px] font-medium text-white hover:bg-[#1b2240]">
            새로 만들기
          </Link>
        </>
      )}
    </div>
  );
}

function ArchiveIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
      <path d="M10 13h4" />
    </svg>
  );
}
