"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { Menu, PackageSearch, Send, X } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Monogram } from "@/components/brand/monogram";
import { megaMenus, primaryLinks, utilityLinks } from "@/config/navigation";

/** Full-height mobile menu. Track and Ship are pinned first — the two jobs most visitors come to do. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // Close when Next.js hides this route with <Activity> during navigation.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu className="size-6" aria-hidden />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-ink shadow-panel duration-300 data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right">
          <div className="flex h-16 items-center justify-between border-b border-line px-5">
            <Monogram className="w-10" title="AEVANTA" />
            <Dialog.Title className="sr-only">Main menu</Dialog.Title>
            <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close menu">
                <X className="size-6" aria-hidden />
              </Button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-10">
            <div className="grid grid-cols-2 gap-3 py-5">
              <Button asChild>
                <Link href="/tracking" onClick={close}>
                  <PackageSearch aria-hidden /> Track
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/shipping" onClick={close}>
                  <Send aria-hidden /> Ship now
                </Link>
              </Button>
            </div>

            <Accordion type="single" collapsible className="border-t border-line">
              {megaMenus.map((group) => (
                <AccordionItem key={group.label} value={group.label} className="border-b border-line">
                  <AccordionTrigger className="py-5 font-display text-lg font-bold text-warm hover:no-underline">
                    {group.label}
                  </AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-1 pb-3">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.href + item.label}>
                            <Link
                              href={item.href}
                              onClick={close}
                              className="flex min-h-12 items-center gap-3 rounded-sm px-2 text-base text-mist hover:bg-white/5 hover:text-warm"
                            >
                              {Icon && <Icon className="size-5 text-signal" aria-hidden />}
                              {item.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <ul>
              {primaryLinks.map((link) => (
                <li key={link.href} className="border-b border-line">
                  <Link
                    href={link.href}
                    onClick={close}
                    className="flex min-h-16 items-center font-display text-lg font-bold text-warm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-6 space-y-1">
              {utilityLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={close}
                      className="flex min-h-11 items-center gap-3 text-sm text-steel-light hover:text-warm"
                    >
                      {Icon && <Icon className="size-4" aria-hidden />}
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
