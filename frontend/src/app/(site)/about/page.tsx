import type { Metadata } from "next";
import { Crosshair, Network, ShieldCheck, TrendingUp } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { SectionHeading } from "@/components/site/section-heading";
import { CtaBand } from "@/components/site/cta-band";
import { Monogram } from "@/components/brand/monogram";
import { Reveal } from "@/components/site/reveal";

export const metadata: Metadata = {
  title: "About",
  description: "AEVANTA Logistics — a logistics brand built on reliability, precision, connectivity and momentum.",
  alternates: { canonical: "/about" },
};

const values = [
  { icon: ShieldCheck, title: "Reliability", text: "Dependable movement and clear communication." },
  { icon: Crosshair, title: "Precision", text: "Disciplined operations and attention to detail." },
  { icon: Network, title: "Connectivity", text: "Connecting destinations, businesses and people." },
  { icon: TrendingUp, title: "Momentum", text: "A forward-looking, ambitious service mindset." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About AEVANTA"
        title="A logistics brand with presence."
        intro="AEVANTA connects people, businesses and markets through courier, international shipping and freight services."
        image="about"
      />

      <section aria-labelledby="mission-heading" className="py-24 md:py-32">
        <div className="container-site grid items-center gap-16 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Our mission" title={<span id="mission-heading">Your shipment, moving with purpose.</span>} />
            <div className="mt-8 space-y-5 text-lg leading-relaxed text-mist">
              <p>
                Shipping should be clear. You should know what it costs before you commit, where your shipment is while it moves, and who to talk to if
                something needs attention.
              </p>
              <p className="text-steel-light">
                That&apos;s the standard AEVANTA is built around: confident, direct communication and operations that never promise more than they can
                deliver.
              </p>
            </div>
          </div>
          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden border border-line bg-ink bg-grid">
            <Monogram className="w-2/3" title="AEVANTA monogram" />
            <span aria-hidden className="absolute right-0 bottom-0 h-1 w-1/3 bg-signal" />
          </div>
        </div>
      </section>

      <section aria-labelledby="values-heading" className="border-t border-line bg-ink py-24 md:py-28">
        <div className="container-site">
          <SectionHeading eyebrow="What we stand for" title={<span id="values-heading">Four principles. Every shipment.</span>} />
          <ul className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {values.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="bg-obsidian">
                <Reveal delay={i * 0.06} className="h-full p-8">
                  <Icon className="size-7 text-signal" strokeWidth={1.6} aria-hidden />
                  <h3 className="mt-6 font-display text-xl font-extrabold text-warm uppercase">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel-light">{text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="promise-heading" className="py-24 md:py-28">
        <div className="container-site max-w-4xl text-center">
          <p className="eyebrow text-signal">Our promise</p>
          <h2 id="promise-heading" className="mt-5 font-display text-display-xl font-extrabold text-warm uppercase">
            Moving the world. <span className="text-signal">Delivering beyond.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-steel-light">
            Clear pricing before you commit. Visibility while your shipment moves. A team that answers. That&apos;s what delivering beyond means to us.
          </p>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
