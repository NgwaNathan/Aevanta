import { cn } from "@/lib/utils";
import { statusGuide, type StatusTone } from "@/content/tracking";
import type { ShipmentStatus } from "@/lib/api/types";

const toneClasses: Record<StatusTone, string> = {
  neutral: "border-line-bright text-mist",
  progress: "border-signal/50 bg-signal/10 text-signal",
  success: "border-success/50 bg-success/10 text-success",
  attention: "border-warning/50 bg-warning/10 text-warning",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ShipmentStatus;
  className?: string;
}) {
  const s = statusGuide[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-xs font-semibold tracking-[0.12em] uppercase",
        toneClasses[s.tone],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  );
}
