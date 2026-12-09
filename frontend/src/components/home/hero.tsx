import Link from "next/link";
import { PackageSearch, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageSlot } from "@/components/site/image-slot";

/**
 * Split hero: obsidian copy panel cut at the monogram angle over full-bleed
 * photography, with an orange stroke tracing the cut.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden bg-obsidian">
      {/* Photography */}
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[64%]">
        {/* Anchor right on narrow crops so the trailer wordmark stays in frame */}
        <ImageSlot slot="homeHero" sizes="(min-width: 1024px) 64vw, 100vw" priority className="object-right lg:object-[68%_50%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-transparent lg:hidden" />
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-obsidian/50 via-transparent to-transparent lg:block" />
      </div>

      {/* Angled copy panel (desktop) */}
      <div aria-hidden className="absolute inset-y-0 left-0 hidden w-[52%] origin-bottom-left -skew-x-[26.4deg] bg-obsidian lg:block" style={{ left: "-12%" }} />
      <div aria-hidden className="absolute inset-y-0 hidden w-2 origin-bottom-left -skew-x-[26.4deg] bg-signal lg:block" style={{ left: "40%" }} />

      <div className="container-site relative -mt-16 pb-28 sm:-mt-24 lg:mt-0 lg:flex lg:min-h-[44rem] lg:items-center lg:pt-16 lg:pb-40 xl:min-h-[48rem]">
        <div className="max-w-xl">
          <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 motion-safe:ease-out">
            <p className="eyebrow mb-6 flex items-center gap-3 text-signal">
              <span aria-hidden className="h-0.5 w-8 -skew-x-[26deg] bg-signal" />
              Global Logistics
            </p>
            <h1 id="hero-heading" className="font-display text-display-2xl font-extrabold uppercase">
              <span className="block">Moving the world.</span>
              <span className="block text-signal">Delivering beyond.</span>
            </h1>
            <p className="mt-7 max-w-md text-lg leading-relaxed text-mist">
              Connecting people, businesses and destinations through reliable logistics and transportation solutions.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/shipping">
                  <Send aria-hidden /> Ship a package
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/tracking">
                  <PackageSearch aria-hidden /> Track your shipment
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
