import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { SectionHeading } from "@/components/site/section-heading";
import { RouteMap } from "@/components/site/route-map";
import { CoverageList } from "@/components/site/coverage-list";
import { CtaBand } from "@/components/site/cta-band";

export const metadata: Metadata = {
  title: "Network",
  description: "AEVANTA network and confirmed service locations. Ask our team to confirm coverage for your route.",
  alternates: { canonical: "/network" },
};

export default function NetworkPage() {
  return (
    <>
      <PageHero
        eyebrow="Our network"
        title="Built to connect."
        intro="AEVANTA connects people and businesses through courier, international and freight services. Coverage is confirmed route by route — so what we list is what we serve."
      />

      <section aria-label="Network graphic" className="relative overflow-hidden py-20">
        <div aria-hidden className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <div className="container-site relative max-w-5xl">
          <RouteMap />
        </div>
      </section>

      <section id="locations" aria-labelledby="locations-heading" className="border-t border-line bg-ink py-24 md:py-28">
        <div className="container-site">
          <SectionHeading
            eyebrow="Find a location"
            title={<span id="locations-heading">Confirmed locations</span>}
            intro="Locations and services confirmed by AEVANTA operations. Don't see yours? Ask us — coverage is growing."
          />
          <div className="mt-12">
            <CoverageList />
          </div>
        </div>
      </section>

      <CtaBand title="Shipping somewhere specific?" text="Tell us the route and our team will confirm availability and send you a price." />
    </>
  );
}
