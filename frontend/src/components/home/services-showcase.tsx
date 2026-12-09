import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { services, type Service } from "@/content/services";
import { Button } from "@/components/ui/button";
import { ImageSlot } from "@/components/site/image-slot";
import { SectionHeading } from "@/components/site/section-heading";
import { ArrowLink } from "@/components/site/arrow-link";
import { Reveal } from "@/components/site/reveal";

/**
 * One service as a mini section: photograph cut at the monogram angle on one
 * side, copy on the other, alternating down the page. A "shipping label" tab
 * docks onto the photo and an orange diagonal traces its inner edge.
 */
function ServiceRow({ service, flip }: { service: Service; flip: boolean }) {
  const Icon = service.icon;
  const division = service.name.replace(/^AEVANTA\s+/i, "");
  const href = `/services/${service.slug}`;

  return (
    <article aria-labelledby={`svc-${service.code}`} className="grid items-center gap-10 lg:grid-cols-12 lg:gap-0">
      {/* Photograph */}
      <Reveal className={cn("relative lg:col-span-7", flip && "lg:order-2")}>
        <Link
          href={href}
          tabIndex={-1}
          aria-hidden
          className={cn(
            "group/img relative block aspect-[4/3] overflow-hidden bg-graphite sm:aspect-[16/10]",
            flip ? "clip-brand-bottom-left" : "clip-brand-bottom",
          )}
        >
          <div className="absolute inset-0 transition-transform duration-700 ease-brand group-hover/img:scale-[1.04]">
            <ImageSlot slot={service.homeImage} sizes="(min-width: 1024px) 58vw, 100vw" />
          </div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-obsidian/70 via-obsidian/0 to-obsidian/20" />
        </Link>

        {/* Shipping-label tab */}
        <div
          className={cn(
            "absolute top-0 flex items-center gap-3 border-t-2 border-signal bg-obsidian px-4 py-3 font-mono text-xs tracking-[0.14em] text-steel-light uppercase",
            flip ? "right-0" : "left-0",
          )}
        >
          <span className="text-signal">{service.index}</span>
          <span aria-hidden className="h-3 w-px bg-line-bright" />
          <span>AEV · {division}</span>
        </div>

        {/* Monogram diagonal on the inner edge */}
        <span
          aria-hidden
          className={cn(
            "absolute bottom-0 hidden h-28 w-1.5 origin-bottom -skew-x-[26.4deg] bg-signal lg:block",
            flip ? "left-[7.5rem]" : "right-[7.5rem]",
          )}
        />
      </Reveal>

      {/* Copy */}
      <Reveal delay={0.08} className={cn("relative lg:col-span-5", flip ? "lg:order-1 lg:pr-12" : "lg:pl-12")}>
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -top-10 right-0 font-display text-[7rem] leading-none font-extrabold text-transparent select-none [-webkit-text-stroke:1px_var(--color-line-strong)]",
            flip && "lg:right-12",
          )}
        >
          {service.index}
        </span>

        <div className="relative">
          <p className="eyebrow flex items-center gap-3 text-signal">
            <span className="flex size-9 items-center justify-center bg-signal/10 text-signal">
              <Icon className="size-4" aria-hidden />
            </span>
            {service.name}
          </p>
          <h3 id={`svc-${service.code}`} className="mt-6 font-display text-display-md font-extrabold text-warm uppercase">
            {service.headline}
          </h3>
          <p className="mt-5 max-w-md text-base leading-relaxed text-steel-light">{service.intro}</p>

          <ul className="mt-7 space-y-3 border-l border-line pl-5">
            {service.idealFor.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-mist">
                <span aria-hidden className="h-0.5 w-3 shrink-0 -skew-x-[26deg] bg-signal" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button asChild size="lg">
              <Link href={href}>
                Explore {division}
                <ArrowRight aria-hidden className="transition-transform duration-200 group-hover/button:translate-x-1" />
              </Link>
            </Button>
            <ArrowLink href="/shipping#rates" tone="warm">
              Get a quote
            </ArrowLink>
          </div>
        </div>
      </Reveal>
    </article>
  );
}

/** Services as stacked mini sections, one per division, alternating sides. */
export function ServicesShowcase() {
  const ordered = [...services].sort((a, b) => a.index.localeCompare(b.index));

  return (
    <section aria-labelledby="services-heading" className="py-24 md:py-32">
      <div className="container-site">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Our services"
            title={<span id="services-heading">Complete logistics solutions</span>}
            intro="Four divisions covering parcels, cross-border shipping, commercial freight and business logistics."
          />
          <ArrowLink href="/services" className="shrink-0">All services</ArrowLink>
        </div>

        <div className="mt-16 space-y-24 md:mt-20 lg:space-y-32">
          {ordered.map((s, i) => (
            <ServiceRow key={s.code} service={s} flip={i % 2 === 1} />
          ))}
        </div>
      </div>
    </section>
  );
}
