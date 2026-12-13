import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Monogram } from "@/components/brand/monogram";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <section className="relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="container-site relative flex min-h-[60vh] flex-col items-start justify-center py-24">
            <Monogram className="w-24" />
            <p className="mt-10 font-mono text-sm text-signal">ERROR 404</p>
            <h1 className="mt-3 font-display text-display-xl font-extrabold text-warm uppercase">Off the route.</h1>
            <p className="mt-5 max-w-lg text-lg text-steel-light">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/">Back to home <ArrowRight aria-hidden /></Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/tracking">Track a shipment</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
