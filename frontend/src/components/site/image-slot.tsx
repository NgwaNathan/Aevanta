import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { hasMedia, media, type MediaKey } from "@/config/media";
import { Monogram } from "@/components/brand/monogram";

type ImageSlotProps = {
  slot: MediaKey;
  sizes: string;
  className?: string;
  priority?: boolean;
};

/**
 * Fills its (positioned) parent with the slot's photograph. If the photo has
 * not been supplied yet, renders an on-brand placeholder instead of a fake image.
 */
export function ImageSlot({ slot, sizes, className, priority }: ImageSlotProps) {
  const item = media[slot];

  if (hasMedia(slot)) {
    return (
      <Image
        src={item.src}
        alt={item.alt}
        fill
        sizes={sizes}
        preload={priority}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${item.alt} (image pending)`}
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-hidden bg-graphite bg-grid",
        className,
      )}
    >
      <Monogram tone="white" className="w-24 opacity-[0.07]" />
      {process.env.NODE_ENV !== "production" && (
        <p className="flex max-w-[80%] items-center gap-2 text-center font-mono text-[11px] text-steel">
          <ImageIcon className="size-3.5 shrink-0" aria-hidden />
          <span>
            {item.hint}
            <br />
            {item.src}
          </span>
        </p>
      )}
    </div>
  );
}
