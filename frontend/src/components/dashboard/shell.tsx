"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessagesSquare,
  Package,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Lockup } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "./auth";
import { ChatUnreadProvider, useChatUnread } from "./chat-unread";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/shipments", label: "Shipments", icon: Package },
  {
    href: "/dashboard/messages",
    label: "Messages",
    icon: MessagesSquare,
    badge: true,
  },
  { href: "/dashboard/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { unread } = useChatUnread();
  return (
    <ul className="space-y-1">
      {NAV.map(({ href, label, icon: Icon, exact, badge }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                active
                  ? "bg-signal/10 text-warm"
                  : "text-steel-light hover:bg-white/5 hover:text-warm",
              )}
            >
              {active && (
                <span
                  aria-hidden
                  className="absolute inset-y-1.5 left-0 w-0.5 bg-signal"
                />
              )}
              <Icon
                className={cn("size-4", active ? "text-signal" : "text-steel")}
                aria-hidden
              />
              {label}
              {badge && unread > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-signal px-1.5 text-[0.6875rem] font-bold text-obsidian">
                  {unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-line px-5">
        <Link
          href="/dashboard"
          aria-label="AEVANTA dashboard home"
          onClick={onNavigate}
        >
          <Lockup className="w-[150px]" />
        </Link>
      </div>
      <div className="px-3 pt-5">
        <Button asChild className="w-full justify-center" size="sm">
          <Link href="/dashboard/shipments/new" onClick={onNavigate}>
            <Plus aria-hidden /> New shipment
          </Link>
        </Button>
      </div>
      <nav aria-label="Dashboard" className="mt-6 flex-1 px-3">
        <p className="eyebrow mb-3 px-3 text-steel">Operations</p>
        <Suspense fallback={null}>
          <NavLinks onNavigate={onNavigate} />
        </Suspense>
      </nav>
      <div className="border-t border-line p-3">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-3 rounded-sm px-3 py-2 text-sm text-steel-light transition-colors hover:bg-white/5 hover:text-warm"
        >
          <ExternalLink className="size-4 text-steel" aria-hidden /> View
          website
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-sm bg-ink px-3 py-3">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center bg-signal/15 font-display text-sm font-bold text-signal uppercase"
          >
            {user?.name.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-warm">
              {user?.name}
            </p>
            <p className="truncate text-xs text-steel">{user?.username}</p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Authenticated dashboard frame: sidebar on desktop, drawer on mobile. Redirects to login when signed out. */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (status === "signed-out") router.replace("/dashboard/login");
  }, [status, router]);

  if (status !== "signed-in") {
    return (
      <div
        className="flex min-h-dvh items-center justify-center text-steel-light"
        role="status"
      >
        <Loader2 className="mr-3 size-5 animate-spin text-signal" aria-hidden />{" "}
        Checking your session…
      </div>
    );
  }

  return (
    <ChatUnreadProvider>
      <div className="min-h-dvh bg-obsidian lg:pl-64">
        <a
          href="#dashboard-main"
          className="sr-only z-[60] bg-signal px-4 py-2 font-semibold text-obsidian focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-[#0e0e10] lg:block print:hidden">
          <SidebarBody />
        </aside>

        {/* Mobile top bar + drawer */}
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-obsidian/95 px-4 backdrop-blur lg:hidden print:hidden">
          <Link href="/dashboard" aria-label="AEVANTA dashboard home">
            <Lockup className="w-[130px]" />
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu aria-hidden />
          </Button>
        </div>
        {open && (
          <div
            className="fixed inset-0 z-40 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard menu"
          >
            <button
              aria-label="Close menu"
              className="absolute inset-0 bg-black/60"
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 w-72 border-r border-line bg-[#0e0e10]">
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-4 right-3"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X aria-hidden />
              </Button>
              <SidebarBody onNavigate={() => setOpen(false)} />
            </div>
          </div>
        )}

        <main
          id="dashboard-main"
          className="px-4 py-8 sm:px-6 lg:px-10 lg:py-10 print:p-0"
        >
          {children}
        </main>
      </div>
    </ChatUnreadProvider>
  );
}

/** Standard page heading for dashboard screens. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between print:hidden">
      <div>
        {eyebrow && (
          <p className="eyebrow mb-3 flex items-center gap-3 text-signal">
            <span aria-hidden className="h-0.5 w-6 -skew-x-[26deg] bg-signal" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-display-md font-extrabold text-warm uppercase">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm text-steel-light">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
