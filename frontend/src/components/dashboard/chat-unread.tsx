"use client";

import { createContext, useContext } from "react";
import { staffApi } from "@/lib/staff/api";
import { useStaffQuery } from "./use-staff";

/*
 * Unread website-chat count for the sidebar badge. Polling it also tells the
 * website widget that the team is online (any open dashboard tab counts).
 */

const SUMMARY_POLL_MS = 20_000;

type ChatUnread = { unread: number; refresh: () => void };
const Ctx = createContext<ChatUnread>({ unread: 0, refresh: () => {} });

export function ChatUnreadProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data, reload } = useStaffQuery(() => staffApi.chatSummary(), [], {
    pollMs: SUMMARY_POLL_MS,
  });
  return (
    <Ctx.Provider value={{ unread: data?.unread ?? 0, refresh: reload }}>
      {children}
    </Ctx.Provider>
  );
}

export const useChatUnread = () => useContext(Ctx);
