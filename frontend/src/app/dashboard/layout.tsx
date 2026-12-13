import type { Metadata } from "next";
import { AuthProvider } from "@/components/dashboard/auth";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s · Dashboard | AEVANTA Logistics",
  },
  robots: { index: false, follow: false, nocache: true },
};

/** Staff dashboard root: session context only. Chrome lives in (app)/layout.tsx so /dashboard/login stays bare. */
export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return <AuthProvider>{children}</AuthProvider>;
}
