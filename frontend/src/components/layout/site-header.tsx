import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { utilityLinks } from "@/config/navigation";
import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";

function AnnouncementBar() {
  return (
    <div className="border-b border-line bg-obsidian">
      <div className="container-site flex h-9 items-center justify-between gap-4 text-[11px] font-semibold tracking-[0.2em] uppercase">
        <p className="truncate text-mist">
          <span className="text-signal">Global Logistics</span>
          <span aria-hidden className="mx-3 text-line-bright">|</span>
          Moving the world. Delivering beyond.
        </p>
        <Link href="/help" className="hidden shrink-0 items-center gap-1.5 text-mist hover:text-signal sm:inline-flex">
          Customer support
          <ArrowRight className="size-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function UtilityNav() {
  return (
    <nav aria-label="Utility" className="hidden border-b border-line bg-ink lg:block">
      <ul className="container-site flex h-10 items-center justify-end gap-7 text-[13px]">
        {utilityLinks.map((link) => {
          const Icon = link.icon;
          return (
            <li key={link.href}>
              <Link href={link.href} className="inline-flex items-center gap-2 text-steel-light transition-colors hover:text-warm">
                {Icon && <Icon className="size-4" aria-hidden />}
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SiteHeader() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-[60] bg-signal px-4 py-2 font-semibold text-obsidian focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <UtilityNav />
      <header className="sticky top-0 z-40 border-b border-line bg-obsidian/95 backdrop-blur supports-[backdrop-filter]:bg-obsidian/85">
        <div className="container-site flex h-16 items-center justify-between gap-6 lg:h-20">
          <Logo compactOnMobile priority />
          <MainNav />
          <div className="flex items-center gap-2">
            <Button asChild size="sm" className="hidden h-10 sm:inline-flex lg:h-11 lg:px-5">
              <Link href="/shipping">Ship now</Link>
            </Button>
            <MobileNav />
          </div>
        </div>
      </header>
    </>
  );
}
