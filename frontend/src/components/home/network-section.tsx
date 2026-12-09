import { Building2, Globe2, Radar, ShieldCheck } from "lucide-react";
import { SectionHeading } from "@/components/site/section-heading";
import { ArrowLink } from "@/components/site/arrow-link";
import { RouteMap } from "@/components/site/route-map";
import { Reveal } from "@/components/site/reveal";

const values = [
  { icon: Globe2, title: "Global connectivity", text: "Logistics services connecting supported destinations and markets." },
  { icon: Radar, title: "Shipment visibility", text: "Track your shipment with accessible progress updates." },
  { icon: ShieldCheck, title: "Reliable and secure", text: "A commitment to handling shipments responsibly." },
  { icon: Building2, title: "For individuals and businesses", text: "Flexible services for personal and commercial shipping needs." },
];

/** "Why AEVANTA" and the network graphic in one section. */
export function NetworkSection() {
  return (
    <section aria-labelledby="why-heading" className="relative overflow-hidden bg-obsidian py-24 md:py-32">
      <div aria-hidden className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)]" />
      <div className="container-site relative grid items-center gap-16 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionHeading eyebrow="Why AEVANTA" title={<span id="why-heading">Logistics without the guesswork.</span>} />
          <ul className="mt-12 grid gap-x-8 gap-y-9 sm:grid-cols-2">
            {values.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <Reveal delay={i * 0.05}>
                  <Icon className="size-6 text-signal" strokeWidth={1.6} aria-hidden />
                  <h3 className="mt-4 font-display text-lg font-bold text-warm">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel-light">{text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
          <ArrowLink href="/network" className="mt-12">Explore our network</ArrowLink>
        </div>
        <Reveal y={24}>
          <RouteMap />
        </Reveal>
      </div>
    </section>
  );
}
