"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, PackageX, Radio, WifiOff } from "lucide-react";
import { api, describeFailure, type ApiResult } from "@/lib/api/client";
import type { PublicShipment } from "@/lib/api/types";
import { normalizeTrackingReference } from "@/lib/validation";
import { TrackingForm } from "./tracking-form";
import { TrackingResult } from "./tracking-result";

const LIVE_INTERVAL_MS = 60_000;

type State =
  | { phase: "idle" }
  | { phase: "loading"; reference: string }
  | { phase: "done"; reference: string; result: ApiResult<PublicShipment> };

/** Tracking page experience. The `ref` query param is the source of truth so results are shareable. */
export function TrackingLookup() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("ref") ?? "";
  const reference = raw ? normalizeTrackingReference(raw) : null;
  const [state, setState] = useState<State>({ phase: "idle" });

  const latestRequest = useRef(0);

  const run = useCallback(async (ref: string) => {
    const requestId = ++latestRequest.current;
    setState({ phase: "loading", reference: ref });
    const result = await api.trackShipment(ref);
    // Ignore responses that arrive after a newer lookup has started.
    if (requestId === latestRequest.current)
      setState({ phase: "done", reference: ref, result });
  }, []);

  useEffect(() => {
    // Syncing with an external system (the API) whenever the URL reference changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reference) void run(reference);
  }, [reference, run]);

  // Live updates: quietly re-check while the page is visible, until delivered.
  const liveRef =
    state.phase === "done" &&
    state.result.ok &&
    state.result.data.status !== "delivered"
      ? state.reference
      : null;
  useEffect(() => {
    if (!liveRef) return;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const requestId = latestRequest.current;
      const result = await api.trackShipment(liveRef);
      // Keep showing the last good data if a background refresh fails.
      if (result.ok && requestId === latestRequest.current)
        setState({ phase: "done", reference: liveRef, result });
    };
    const timer = setInterval(refresh, LIVE_INTERVAL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [liveRef]);

  const onTrack = (ref: string) => {
    if (ref === reference) void run(ref);
    else
      router.replace(`${pathname}?ref=${encodeURIComponent(ref)}`, {
        scroll: false,
      });
  };

  return (
    <div className="space-y-8">
      <TrackingForm
        key={reference ?? "empty"}
        defaultValue={reference ?? raw}
        onTrack={onTrack}
        loading={state.phase === "loading"}
        size="lg"
      />

      <div aria-live="polite" aria-busy={state.phase === "loading"}>
        {raw && !reference && (
          <Notice icon={PackageX} title="Invalid tracking number">
            “{raw}” is not a valid AEVANTA tracking number. Tracking numbers
            look like <span className="font-mono">AEV-7K2M-9QXA-41HD</span>.
          </Notice>
        )}
        {state.phase === "loading" && <ResultSkeleton />}
        {state.phase === "done" && (
          <Outcome state={state} onRetry={() => run(state.reference)} />
        )}
      </div>
    </div>
  );
}

function Outcome({
  state,
  onRetry,
}: {
  state: Extract<State, { phase: "done" }>;
  onRetry: () => void;
}) {
  const { result, reference } = state;
  if (result.ok) {
    const live = result.data.status !== "delivered";
    return (
      <div>
        {live && (
          <p className="mb-3 flex items-center justify-end gap-2 text-xs font-medium text-signal">
            <Radio className="size-4 motion-safe:animate-pulse" aria-hidden />
            Live — updates appear automatically
          </p>
        )}
        <TrackingResult shipment={result.data} />
      </div>
    );
  }

  if (result.kind === "not_found") {
    return (
      <Notice icon={PackageX} title="No shipment found">
        We couldn&apos;t find a shipment with the number{" "}
        <span className="font-mono text-warm">{reference}</span>. Check the
        number on your receipt or confirmation email. New shipments can take a
        short time to appear. Still stuck?{" "}
        <Link
          href="/help#tracking"
          className="text-signal underline-offset-4 hover:underline"
        >
          Get tracking help
        </Link>
        .
      </Notice>
    );
  }
  const Icon = result.kind === "network" ? WifiOff : AlertTriangle;
  return (
    <Notice icon={Icon} title="Tracking is temporarily unavailable">
      {describeFailure(result)}{" "}
      {result.kind !== "not_configured" && (
        <button
          type="button"
          onClick={onRetry}
          className="font-semibold text-signal underline-offset-4 hover:underline"
        >
          Try again
        </button>
      )}
    </Notice>
  );
}

function Notice({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex gap-4 border border-line border-l-2 border-l-signal bg-ink p-6"
    >
      <Icon className="mt-0.5 size-5 shrink-0 text-signal" aria-hidden />
      <div>
        <p className="font-semibold text-warm">{title}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-steel-light">
          {children}
        </p>
      </div>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div
      className="animate-pulse border border-line bg-ink p-8"
      aria-label="Loading shipment"
    >
      <div className="h-3 w-28 bg-slate" />
      <div className="mt-3 h-6 w-64 bg-slate" />
      <div className="mt-8 h-5 w-80 max-w-full bg-slate" />
      <div className="mt-8 grid grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-1.5 bg-slate" />
        ))}
      </div>
    </div>
  );
}
