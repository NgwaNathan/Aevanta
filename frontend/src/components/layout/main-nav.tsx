"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationMenu as Nav } from "radix-ui";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { megaMenus, primaryLinks, type NavGroup } from "@/config/navigation";

const triggerClass =
  "group/trigger relative inline-flex h-20 items-center gap-1.5 px-3 text-sm font-medium text-mist transition-colors duration-150 outline-none hover:text-warm focus-visible:text-warm data-[state=open]:text-warm xl:px-4";

/** Orange underline that marks the active section. */
function ActiveBar({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute inset-x-3 bottom-0 h-0.5 origin-left scale-x-0 bg-signal transition-transform duration-200 xl:inset-x-4",
        active && "scale-x-100",
        "group-hover/trigger:scale-x-100 group-data-[state=open]/trigger:scale-x-100",
      )}
    />
  );
}

/**
 * One active section at a time. Several menus link to the same pages
 * (e.g. Freight lives under Shipping, Services and Business), so the
 * section is decided by URL prefix, most specific first.
 */
const sectionByPrefix: [string, string][] = [
  ["/services/business", "Business"],
  ["/services", "Services"],
  ["/shipping", "Shipping"],
  ["/tracking", "Tracking"],
  ["/network", "Network"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

function activeSection(pathname: string) {
  return sectionByPrefix.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"))?.[1];
}

function MegaPanel({ group }: { group: NavGroup }) {
  return (
    <div className="container-site grid gap-10 py-10 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <div className="relative border-l-2 border-signal pl-6">
        <p className="eyebrow text-signal">{group.label}</p>
        <p className="mt-3 font-display text-xl font-bold text-warm">{group.intro}</p>
        <Nav.Link asChild>
          <Link
            href={group.href}
            className="group/all mt-6 inline-flex items-center gap-2 text-sm font-semibold tracking-[0.06em] text-signal uppercase hover:text-warm"
          >
            Explore {group.label.toLowerCase()}
            <ArrowRight aria-hidden className="size-4 transition-transform group-hover/all:translate-x-1" />
          </Link>
        </Nav.Link>
      </div>
      <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {group.items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href + item.label}>
              <Nav.Link asChild>
                <Link
                  href={item.href}
                  className="group/item flex gap-4 rounded-sm p-4 transition-colors duration-150 hover:bg-white/[0.04] focus-visible:bg-white/[0.04]"
                >
                  {Icon && (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-sm border border-line-strong text-signal transition-colors duration-150 group-hover/item:border-signal">
                      <Icon className="size-5" aria-hidden />
                    </span>
                  )}
                  <span>
                    <span className="block font-semibold text-warm">{item.label}</span>
                    {item.description && (
                      <span className="mt-1 block text-sm leading-snug text-steel-light">{item.description}</span>
                    )}
                  </span>
                </Link>
              </Nav.Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Desktop primary navigation with full-width mega menus. Hidden below `lg`. */
export function MainNav() {
  const active = activeSection(usePathname());

  return (
    <Nav.Root aria-label="Main" className="static hidden lg:block" delayDuration={80}>
      <Nav.List className="flex items-center">
        {megaMenus.map((group) => (
          <Nav.Item key={group.label} value={group.label}>
            <Nav.Trigger className={triggerClass}>
              {group.label}
              <ChevronDown
                aria-hidden
                className="size-3.5 transition-transform duration-200 group-data-[state=open]/trigger:rotate-180"
              />
              <ActiveBar active={active === group.label} />
            </Nav.Trigger>
            <Nav.Content className="data-[motion^=from-]:animate-in data-[motion^=from-]:fade-in data-[motion^=to-]:animate-out data-[motion^=to-]:fade-out">
              <MegaPanel group={group} />
            </Nav.Content>
          </Nav.Item>
        ))}
        {primaryLinks.map((link) => (
          <Nav.Item key={link.href}>
            <Nav.Link asChild active={active === link.label}>
              <Link href={link.href} className={triggerClass}>
                {link.label}
                <ActiveBar active={active === link.label} />
              </Link>
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav.List>

      <div className="absolute inset-x-0 top-full">
        <Nav.Viewport className="relative h-(--radix-navigation-menu-viewport-height) w-full overflow-hidden border-y border-line bg-ink shadow-panel transition-[height] duration-200 ease-brand data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in" />
      </div>
    </Nav.Root>
  );
}
