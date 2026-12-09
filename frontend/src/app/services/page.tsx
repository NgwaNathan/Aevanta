import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHero } from "@/components/site/page-hero";
import { ImageSlot } from "@/components/site/image-slot";
import { CtaBand } from "@/components/site/cta-band";
import { Reveal } from "@/components/site/reveal";
import { services } from "@/content/services";

export const metadata: Metadata = {
  title: "Services",
  description: "AEVANTA Express, International, Freight and Business — courier, cross-border, cargo and business logistics services.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Our services"
        title="Complete logistics solutions"
        intro="Four service divisions — from a single parcel to commercial cargo — operated to one standard."
        image="services"
      />
      <section aria-label="Service divisions" className="py-24 md:py-28">
        <ul className="container-site space-y-4">
          {services.map((s, i) => {
            const Icon = s.icon;
            return (
              <li key={s.code}>
                <Reveal delay={i * 0.04}>
                  <Link
                    href={`/services/${s.slug}`}
                    className="group/row grid overflow-hidden border border-line bg-ink transition-colors hover:border-line-bright md:grid-cols-[1fr_1.4fr]"
                  >
                    <div className="relative aspect-[16/9] overflow-hidden md:aspect-auto md:min-h-72">
                      <div className="absolute inset-0 transition-transform duration-500 ease-brand group-hover/row:scale-105">
                        <ImageSlot slot={s.image} sizes="(min-width: 768px) 40vw, 100vw" />
                      </div>
                    </div>
                    <div className="flex flex-col justify-center p-8 md:p-12">
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-xs text-signal">{s.index}</span>
                        <Icon className="size-5 text-signal" aria-hidden />
                      </div>
                      <h2 className="mt-4 font-display text-display-md font-extrabold text-warm uppercase">{s.name}</h2>
                      <p className="mt-3 max-w-lg text-steel-light">{s.intro}</p>
                      <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-signal uppercase">
                        Explore {s.name.replace("AEVANTA ", "")}
                        <ArrowRight className="size-4 transition-transform group-hover/row:translate-x-1" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </section>
      <CtaBand />
    </>
  );
}
