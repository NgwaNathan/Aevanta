import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "./page-hero";
import { SectionHeading } from "./section-heading";
import { CtaBand } from "./cta-band";
import { Reveal } from "./reveal";
import { HowItWorks } from "@/components/home/how-it-works";
import { getService, services } from "@/content/services";

function requireService(slug: string) {
  const service = getService(slug);
  if (!service) throw new Error(`Unknown service: ${slug}`);
  return service;
}

export function serviceMetadata(slug: string): Metadata {
  const service = requireService(slug);
  return {
    title: service.name,
    description: service.intro,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: { title: `${service.name} | AEVANTA Logistics`, description: service.intro },
  };
}

/** Shared layout for the four service-division pages. */
export function ServicePage({ slug }: { slug: string }) {
  const service = requireService(slug);
  const Icon = service.icon;
  const isCargo = service.code === "freight" || service.code === "business";
  const primary = isCargo
    ? { label: "Talk to our team", href: "/contact?topic=business" }
    : { label: "Request rates", href: "/shipping#rates" };

  return (
    <>
      <PageHero eyebrow={service.name} title={service.headline} intro={service.intro} image={service.image}>
        <Button asChild size="lg">
          <Link href={primary.href}>
            {primary.label} <ArrowRight aria-hidden />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/tracking">Track a shipment</Link>
        </Button>
      </PageHero>

      <section aria-labelledby="included-heading" className="py-24 md:py-28">
        <div className="container-site grid gap-16 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <span className="flex size-14 items-center justify-center border border-line-strong text-signal">
              <Icon className="size-7" strokeWidth={1.6} aria-hidden />
            </span>
            <SectionHeading className="mt-8" eyebrow="What's included" title={<span id="included-heading">{service.short}</span>} />
            <div className="mt-10 border-t border-line pt-8">
              <h3 className="eyebrow text-steel">Ideal for</h3>
              <ul className="mt-5 space-y-3">
                {service.idealFor.map((item) => (
                  <li key={item} className="flex gap-3 text-mist">
                    <Check className="mt-0.5 size-5 shrink-0 text-signal" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <ul className="grid gap-px self-start border border-line bg-line sm:grid-cols-2">
            {service.includes.map((item, i) => (
              <li key={item.title} className="bg-obsidian">
                <Reveal delay={i * 0.05} className="h-full p-8">
                  <span className="font-mono text-xs text-signal">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-4 font-display text-lg font-bold text-warm">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel-light">{item.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {service.feature && (
        <section id={service.feature.id} aria-labelledby={`${service.feature.id}-heading`} className="border-t border-line bg-ink py-24 md:py-28">
          <div className="container-site grid items-start gap-12 lg:grid-cols-2">
            <SectionHeading
              eyebrow={service.feature.eyebrow}
              title={<span id={`${service.feature.id}-heading`}>{service.feature.title}</span>}
              intro={service.feature.text}
            />
            <div className="border border-line bg-obsidian p-8 md:p-10">
              <h3 className="eyebrow text-steel">What we&apos;ll ask about</h3>
              <ul className="mt-6 space-y-4">
                {service.feature.points.map((p) => (
                  <li key={p} className="flex gap-3 text-mist">
                    <span aria-hidden className="mt-2 h-0.5 w-4 shrink-0 -skew-x-[26deg] bg-signal" />
                    {p}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-8">
                <Link href="/contact?topic=business">
                  Start an enquiry <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      <HowItWorks />

      <section aria-labelledby="other-heading" className="py-20">
        <div className="container-site">
          <h2 id="other-heading" className="eyebrow text-steel">Other AEVANTA services</h2>
          <ul className="mt-6 grid gap-px border border-line bg-line sm:grid-cols-3">
            {services
              .filter((s) => s.code !== service.code)
              .map((s) => (
                <li key={s.code} className="bg-obsidian">
                  <Link href={`/services/${s.slug}`} className="group/o flex h-full items-center justify-between gap-4 p-6 hover:bg-graphite">
                    <span>
                      <span className="block font-display font-bold text-warm">{s.name}</span>
                      <span className="mt-1 block text-sm text-steel-light">{s.short}</span>
                    </span>
                    <ArrowRight className="size-5 shrink-0 text-signal transition-transform group-hover/o:translate-x-1" aria-hidden />
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
