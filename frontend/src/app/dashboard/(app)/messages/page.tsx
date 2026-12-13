import type { Metadata } from "next";
import { Messages } from "@/components/dashboard/messages";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage() {
  return <Messages />;
}
