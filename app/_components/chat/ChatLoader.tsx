"use client";

import dynamic from "next/dynamic";
import type { SetupRequest } from "@/lib/setup-types";

// Saved chats live in localStorage, so the session is only rendered in the browser.
const ChatResume = dynamic(() => import("./ChatResume"), { ssr: false });

export default function ChatLoader(props: { id: string } | { request: SetupRequest; templateSlug?: string }) {
  return <ChatResume {...props} />;
}
