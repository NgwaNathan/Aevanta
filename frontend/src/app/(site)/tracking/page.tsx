import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/site/page-hero";
import { SectionHeading } from "@/components/site/section-heading";
import { ArrowLink } from "@/components/site/arrow-link";
import { TrackingLookup } from "@/components/tracking/tracking-lookup";
import { TrackingForm } from "@/components/tracking/tracking-form";
import { StatusBadge } from "@/components/tracking/status-badge";
import { statusGuide } from "@/content/tracking";
import { SHIPMENT_STATUSES } from "@/lib/api/types";

export const metadata: Metadata = {
  title: "Track a Shipment",
  description: "Track your AEVANTA shipment with your tracking number. No account required.",
  alternates: { canonical: "/tracking" },
};

export default function TrackingPage() {
  return (
    <>
      <PageHero
        eyebrow="Shipment tracking"
        title="Track your shipment"
        intro="Enter your AEVANTA tracking number for the latest status and full tracking history. No account required."
      />

      <section aria-label="Tracking" className="py-16 md:py-20">
        <div className="container-site max-w-4xl">
          {/* The lookup reads ?ref= — render a plain form until URL data is available. */}
          <Suspense fallback={<TrackingForm size="lg" />}>
            <TrackingLookup />
          </Suspense>
          <p className="mt-6 text-sm text-steel-light">
            Your tracking number starts with <span className="font-mono text-mist">AEV-</span> and appears on your receipt and confirmation email.
          </p>
        </div>
      </section>

      <section id="status-guide" aria-labelledby="status-guide-heading" className="border-t border-line bg-ink py-24 md:py-28">
        <div className="container-site">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              eyebrow="Status guide"
              title={<span id="status-guide-heading">What each status means</span>}
              intro="Statuses are recorded by AEVANTA operations as your shipment moves. Not every shipment passes through every status."
            />
            <ArrowLink href="/help#tracking" className="shrink-0">Tracking help</ArrowLink>
          </div>
          <dl className="mt-14 grid gap-px border border-line bg-line md:grid-cols-2">
            {SHIPMENT_STATUSES.map((s) => (
              <div key={s} className="bg-obsidian p-7">
                <dt>
                  <StatusBadge status={s} />
                </dt>
                <dd className="mt-4 text-sm leading-relaxed text-steel-light">{statusGuide[s].meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
