import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import { TrackQuotePanel } from "@/components/home/track-quote-panel";
import { QuickTools } from "@/components/home/quick-tools";
import { ServicesShowcase } from "@/components/home/services-showcase";
import { HowItWorks } from "@/components/home/how-it-works";
import { NetworkSection } from "@/components/home/network-section";
import { BusinessBand } from "@/components/home/business-band";
import { CtaBand } from "@/components/site/cta-band";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />

      {/* Track / quote panel docks onto the hero edge, quick tools beside it */}
      <section aria-label="Shipment tools" className="relative z-10 -mt-20 lg:-mt-24">
        <div className="container-site grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <TrackQuotePanel />
          <div className="lg:mt-24">
            <QuickTools />
          </div>
        </div>
      </section>

      <ServicesShowcase />
      <HowItWorks />
      <NetworkSection />
      <BusinessBand />
      <CtaBand
        title="Ready to move?"
        text="Tell us what you need to ship and our team will help you find the right logistics solution."
        cta={{ label: "Request a quote", href: "/shipping#rates" }}
      />
    </>
  );
}
