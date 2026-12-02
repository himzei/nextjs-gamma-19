import type { Metadata } from "next";
import Sidebar from "../../_components/Sidebar";
import RecentChats from "../../_components/chats/RecentChats";

export const metadata: Metadata = { title: "최근 채팅 | Gamma UI 클론" };

export default function ChatsPage() {
  return (
    <>
      <Sidebar active="최근 채팅" />
      <RecentChats />
    </>
  );
}
