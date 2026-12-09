"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp, ListChecks, PackageSearch, Receipt } from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { TrackingForm } from "@/components/tracking/tracking-form";
import { RateRequestForm } from "@/components/forms/rate-request-form";

const tabs = [
  { value: "track", label: "Track", icon: PackageSearch },
  { value: "quote", label: "Get a quote", icon: Receipt },
] as const;

/** Track / quote tabs docked onto the hero edge. Track is the default — it's the most common job. */
export function TrackQuotePanel() {
  const [tab, setTab] = useState<string>("track");

  return (
    <TabsPrimitive.Root value={tab} onValueChange={setTab} className="border border-line-strong bg-ink shadow-panel">
      <TabsPrimitive.List aria-label="Shipment tools" className="flex border-b border-line">
        {tabs.map(({ value, label, icon: Icon }) => (
          <TabsPrimitive.Trigger
            key={value}
            value={value}
            className={cn(
              "group/tab relative inline-flex h-16 items-center gap-2.5 px-6 text-sm font-semibold tracking-[0.08em] text-steel-light uppercase transition-colors duration-150 hover:text-warm focus-visible:text-warm focus-visible:-outline-offset-4 md:px-8",
              "after:absolute after:inset-x-6 after:bottom-[-1px] after:h-0.5 after:origin-left after:scale-x-0 after:bg-signal after:transition-transform after:duration-200 md:after:inset-x-8",
              "data-[state=active]:text-warm data-[state=active]:after:scale-x-100",
            )}
          >
            <Icon className="size-4.5 group-data-[state=active]/tab:text-signal" aria-hidden />
            {label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>

      <TabsPrimitive.Content value="track" className="p-6 outline-none md:p-8">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-warm uppercase md:text-2xl">Track your shipment</h2>
        <p className="mt-2 text-sm text-steel-light">Enter your AEVANTA tracking number for the latest status. No account required.</p>
        <TrackingForm className="mt-6" />
        <div className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-sm">
          <Link href="/help#tracking" className="inline-flex items-center gap-2 font-medium text-signal hover:text-warm">
            <CircleHelp className="size-4" aria-hidden /> Find tracking help
          </Link>
          <Link href="/tracking#status-guide" className="inline-flex items-center gap-2 font-medium text-signal hover:text-warm">
            <ListChecks className="size-4" aria-hidden /> What statuses mean
          </Link>
        </div>
      </TabsPrimitive.Content>

      <TabsPrimitive.Content value="quote" className="p-6 outline-none md:p-8">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-warm uppercase md:text-2xl">Request a shipping quote</h2>
        <p className="mt-2 mb-6 text-sm text-steel-light">
          Tell us the route and size. Our team replies with a price — or{" "}
          <Link href="/shipping#rates" className="text-signal underline-offset-4 hover:underline">
            add more detail
          </Link>
          .
        </p>
        <RateRequestForm variant="compact" />
      </TabsPrimitive.Content>
    </TabsPrimitive.Root>
  );
}
