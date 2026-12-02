/*
 * Saved chats (browser only). There is no server-side storage, so every chat session is
 * kept in localStorage: a small index for the "최근 채팅" list plus one snapshot per chat
 * that ChatSession restores to continue exactly where the user left off.
 */

import type { SetupForm, SetupRequest } from "@/lib/setup-types";

const INDEX_KEY = "gammai:chats";
const CHAT_KEY = (id: string) => `gammai:chat:${id}`;
const CHANGE_EVENT = "gammai:chats-changed";

export type ChatMeta = {
  id: string;
  title: string;
  /** What the user is looking at now, shown under the title. */
  stage: "setup" | "plan" | "deck";
  updatedAt: number;
  createdAt: number;
  archived?: boolean;
};

/**
 * Everything ChatSession needs to rebuild its screen. The fields mirror its state; their
 * shapes live in ChatSession, so they are typed loosely here and checked there.
 */
export type ChatSnapshot = {
  v: 1;
  id: string;
  request: SetupRequest;
  /** Template the user picked, if any (the deck may still use the default one). */
  template?: string;
  log: unknown[];
  form: SetupForm | null;
  answers: Record<string, unknown>;
  view: "setup" | "plan" | "deck";
  steps: Record<string, string>;
  outline: unknown;
  deck: unknown;
  selected: number;
  panelOpen: boolean;
  collapsed: boolean;
};

export const newChatId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);

function readIndex(): ChatMeta[] {
  try {
    const list = JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeIndex(list: ChatMeta[]) {
  localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  cache = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function loadChat(id: string): ChatSnapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(CHAT_KEY(id)) ?? "null");
    return s && s.v === 1 && s.id === id ? s : null;
  } catch {
    return null;
  }
}

/** Save a snapshot and bump the chat to the top of the list. Returns false if storage is full. */
export function saveChat(snap: ChatSnapshot, title: string): boolean {
  try {
    localStorage.setItem(CHAT_KEY(snap.id), JSON.stringify(snap));
  } catch {
    return false;
  }
  const list = readIndex();
  const old = list.find((c) => c.id === snap.id);
  const t = Date.now();
  const meta: ChatMeta = { id: snap.id, title, stage: snap.view, updatedAt: t, createdAt: old?.createdAt ?? t, archived: old?.archived };
  writeIndex([meta, ...list.filter((c) => c.id !== snap.id)]);
  return true;
}

export function setArchived(id: string, archived: boolean) {
  writeIndex(readIndex().map((c) => (c.id === id ? { ...c, archived: archived || undefined } : c)));
}

export function deleteChat(id: string) {
  localStorage.removeItem(CHAT_KEY(id));
  writeIndex(readIndex().filter((c) => c.id !== id));
}

/* ---- useSyncExternalStore plumbing (stable snapshot between changes) */

let cache: ChatMeta[] | null = null;
const EMPTY: ChatMeta[] = [];

export function subscribeChats(onChange: () => void) {
  const local = () => {
    cache = null;
    onChange();
  };
  const storage = (e: StorageEvent) => {
    if (e.key === INDEX_KEY) local();
  };
  window.addEventListener(CHANGE_EVENT, local);
  window.addEventListener("storage", storage); // other tabs
  return () => {
    window.removeEventListener(CHANGE_EVENT, local);
    window.removeEventListener("storage", storage);
  };
}

export const getChats = () => (cache ??= readIndex());
export const getServerChats = () => EMPTY;

/* ---- a minute clock for "n분 전" labels; 0 on the server and while hydrating */

export function subscribeClock(onChange: () => void) {
  const t = setInterval(onChange, 30_000);
  return () => clearInterval(t);
}
export const getClock = () => Math.floor(Date.now() / 60_000) * 60_000;
export const getServerClock = () => 0;

/** "방금 전", "5분 전", "3시간 전", "1일 전", "2주 전", then a date. */
export function timeAgo(t: number, now = Date.now()) {
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "방금 전";
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400 / 7)}주 전`;
  const d = new Date(t);
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}
