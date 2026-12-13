import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageSlot } from "@/components/site/image-slot";

export function BusinessBand() {
  return (
    <section aria-labelledby="business-heading" className="relative isolate flex min-h-[34rem] items-end overflow-hidden md:min-h-[40rem] md:items-center">
      <div className="absolute inset-0 -z-10">
        <ImageSlot slot="homeBusinessBand" sizes="100vw" className="object-[65%_40%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/70 to-obsidian/20 md:bg-gradient-to-r md:from-obsidian md:via-obsidian/75 md:to-transparent" />
      </div>
      <div className="container-site py-20">
        <div className="max-w-xl border-l-2 border-signal pl-6 md:pl-8">
          <p className="eyebrow text-signal">AEVANTA Business</p>
          <h2 id="business-heading" className="mt-5 font-display text-display-xl font-extrabold text-warm uppercase">
            Your business moves. <span className="text-signal">We move with it.</span>
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-mist">Logistics, freight and shipping support designed for growing businesses.</p>
          <Button asChild size="lg" className="mt-9">
            <Link href="/services/business">
              Explore business solutions <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
