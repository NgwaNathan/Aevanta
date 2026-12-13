import type { Metadata } from "next";
import { EmailSettingsPage } from "@/components/dashboard/email-settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <EmailSettingsPage />;
}
