import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Decorative network graphic. The arcs are ILLUSTRATIVE ONLY — they do not
 * represent active AEVANTA routes. Real coverage comes from /api/public/coverage/.
 */

// Equirectangular projection matching scripts/generate-world-dots.mjs (1000×500).
const project = (lon: number, lat: number) => [((lon + 180) / 360) * 1000, ((90 - lat) / 180) * 500] as const;

// Generic regional anchor points (not service locations).
const hub = project(8, 30);
const points = [project(-75, 40), project(-46, -20), project(32, -10), project(55, 24), project(78, 20), project(115, 2), project(2, 49)];

function arc([x1, y1]: readonly [number, number], [x2, y2]: readonly [number, number]) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.28;
  return `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
}

export function RouteMap({ className }: { className?: string }) {
  return (
    <figure className={cn("relative", className)}>
      <div className="relative aspect-[2/1] w-full">
        <Image src="/assets/aevanta/graphics/world-dots.svg" alt="" fill unoptimized className="object-contain opacity-80" />
        <svg viewBox="0 0 1000 500" className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="route-grad" x1="0" x2="1">
              <stop offset="0" stopColor="#FF6A00" stopOpacity="0.15" />
              <stop offset="1" stopColor="#FF6A00" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id="route-glow">
              <stop offset="0" stopColor="#FF6A00" stopOpacity="0.55" />
              <stop offset="1" stopColor="#FF6A00" stopOpacity="0" />
            </radialGradient>
          </defs>
          {points.map((p, i) => (
            <path
              key={i}
              d={arc(hub, p)}
              fill="none"
              stroke="url(#route-grad)"
              strokeWidth="1.6"
              strokeDasharray="4 6"
              className="motion-safe:animate-[route-dash_2.4s_linear_infinite]"
            />
          ))}
          {[hub, ...points].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={i === 0 ? 22 : 14} fill="url(#route-glow)" />
              <circle cx={x} cy={y} r={i === 0 ? 4.5 : 3} fill="#FF6A00" />
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="mt-4 text-xs text-steel-light">
        Illustrative graphic. Service coverage is confirmed per shipment and listed on our network page.
      </figcaption>
    </figure>
  );
}
