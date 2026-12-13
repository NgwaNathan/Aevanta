"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { normalizeTrackingReference } from "@/lib/validation";

type TrackingFormProps = {
  defaultValue?: string;
  /** If omitted, the form navigates to /tracking?ref=… */
  onTrack?: (reference: string) => void;
  loading?: boolean;
  className?: string;
  size?: "default" | "lg";
};

export function TrackingForm({
  defaultValue = "",
  onTrack,
  loading = false,
  className,
  size = "default",
}: TrackingFormProps) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) {
      setError("Enter your tracking number.");
      return;
    }
    const reference = normalizeTrackingReference(value);
    if (!reference) {
      setError(
        "That doesn't look like a AEVANTA tracking number. It should look like AEV-7K2M-9QXA-41HD.",
      );
      return;
    }
    setError(null);
    setValue(reference);
    if (onTrack) onTrack(reference);
    else router.push(`/tracking?ref=${encodeURIComponent(reference)}`);
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className={className}
      role="search"
      aria-label="Track a shipment"
    >
      <label htmlFor={`${id}-ref`} className="sr-only">
        Tracking number
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <PackageSearch
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel"
          />
          <Input
            id={`${id}-ref`}
            name="reference"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Enter your tracking number"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-err` : undefined}
            className={cn(
              "pl-12 font-mono tracking-wider placeholder:font-sans placeholder:tracking-normal",
              size === "lg" ? "h-14 text-base" : "h-13",
            )}
          />
        </div>
        <Button
          type="submit"
          disabled={loading}
          className={cn(size === "lg" ? "h-14 px-8" : "h-13 px-7")}
        >
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {loading ? "Tracking…" : "Track shipment"}
        </Button>
      </div>
      <p
        id={`${id}-err`}
        role="alert"
        className={cn("text-sm text-error", error ? "mt-3" : "sr-only")}
      >
        {error}
      </p>
    </form>
  );
}
