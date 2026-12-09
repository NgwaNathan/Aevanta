import { cn } from "@/lib/utils";
import type { MediaKey } from "@/config/media";
import { ImageSlot } from "./image-slot";

type PageHeroProps = {
  eyebrow: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  image?: MediaKey;
  children?: React.ReactNode;
};

/**
 * Internal-page hero. With an image: split composition cut by the brand
 * diagonal. Without: compact typographic header on the structural grid.
 */
export function PageHero({ eyebrow, title, intro, image, children }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-obsidian">
      {image && (
        <div className="absolute inset-y-0 right-0 hidden w-[52%] lg:block">
          <ImageSlot slot={image} sizes="52vw" priority />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-obsidian via-obsidian/40 to-transparent" />
          <div aria-hidden className="absolute inset-y-0 -left-24 w-48 origin-bottom-left -skew-x-[26.4deg] bg-obsidian" />
          <div aria-hidden className="absolute inset-y-0 left-[5.5rem] w-1.5 origin-bottom-left -skew-x-[26.4deg] bg-signal" />
        </div>
      )}
      {!image && <div aria-hidden className="absolute inset-0 bg-grid [mask-image:linear-gradient(to_bottom,black,transparent)]" />}

      <div className={cn("container-site relative", image ? "py-20 lg:py-32" : "py-16 lg:py-24")}>
        <div className={cn(image ? "max-w-xl" : "max-w-3xl")}>
          <p className="eyebrow mb-5 flex items-center gap-3 text-signal">
            <span aria-hidden className="h-0.5 w-8 -skew-x-[26deg] bg-signal" />
            {eyebrow}
          </p>
          <h1 className="font-display text-display-xl font-extrabold uppercase">{title}</h1>
          {intro && <p className="mt-6 text-lg leading-relaxed text-steel-light">{intro}</p>}
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>

      {image && (
        <div className="relative aspect-[16/9] w-full lg:hidden">
          <ImageSlot slot={image} sizes="100vw" />
        </div>
      )}
    </section>
  );
}
