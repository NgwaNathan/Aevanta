import { ArrowRight, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { countryName } from "@/content/countries";
import { progressPath, statusGuide } from "@/content/tracking";
import type { Place, PublicShipment } from "@/lib/api/types";
import { StatusBadge } from "./status-badge";
import { ShipmentMap } from "./shipment-map";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "short",
});
const dateOnly = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

function placeLabel(p: Place | null) {
  if (!p) return null;
  return [p.city, p.region, p.country ? countryName(p.country) : null]
    .filter(Boolean)
    .join(", ");
}

const kg = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const lb = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

function ShipmentDetails({ shipment }: { shipment: PublicShipment }) {
  const pkg = shipment.package;
  const rows = [
    { label: "From", value: placeLabel(shipment.origin) },
    { label: "To", value: placeLabel(shipment.destination) },
    {
      label: "Ship date",
      value: dateOnly.format(new Date(shipment.created_at)),
    },
    { label: "Service", value: shipment.service },
    { label: "Pieces", value: pkg ? String(pkg.pieces) : null },
    {
      label: "Total weight",
      value: pkg?.weight_kg
        ? `${kg.format(pkg.weight_kg)} kg (${lb.format(pkg.weight_kg * 2.20462)} lb)`
        : null,
    },
    { label: "Packaging", value: pkg?.packaging || null },
  ].filter((r) => r.value);

  return (
    <section aria-labelledby="details-heading">
      <h3 id="details-heading" className="eyebrow text-steel">
        Shipment details
      </h3>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border border-line bg-graphite/60 p-5 sm:p-6">
        {rows.map((r) => (
          <div
            key={r.label}
            className={cn(
              "min-w-0",
              (r.label === "From" || r.label === "To") &&
                "col-span-2 sm:col-span-1",
            )}
          >
            <dt className="text-xs text-steel">{r.label}</dt>
            <dd className="mt-1 text-sm font-medium break-words text-mist">
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Progress({ shipment }: { shipment: PublicShipment }) {
  const idx = progressPath.indexOf(shipment.status);
  // Off-path states (customs / exception) sit between in-transit and out-for-delivery.
  const reached = idx >= 0 ? idx : progressPath.indexOf("in_transit");
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Shipment progress">
      {progressPath.map((step, i) => (
        <li key={step} className="min-w-0">
          <span
            aria-hidden
            className={cn(
              "block h-1.5 -skew-x-[26deg]",
              i <= reached
                ? shipment.status === "exception" && i === reached
                  ? "bg-warning"
                  : "bg-signal"
                : "bg-line-strong",
            )}
          />
          <span
            className={cn(
              "mt-2 hidden truncate text-[11px] font-medium tracking-wide uppercase sm:block",
              i <= reached ? "text-mist" : "text-steel",
            )}
          >
            {statusGuide[step].label}
          </span>
          <span className="sr-only">
            {i <= reached ? " (reached)" : " (pending)"}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function TrackingResult({ shipment }: { shipment: PublicShipment }) {
  const latest = shipment.events[0];
  const facts = [
    { label: "Service", value: shipment.service },
    { label: "Created", value: dateOnly.format(new Date(shipment.created_at)) },
    {
      label: "Last update",
      value: dateTime.format(
        new Date(latest?.occurred_at ?? shipment.updated_at),
      ),
    },
  ];

  return (
    <article
      aria-labelledby="shipment-heading"
      className="border border-line bg-ink"
    >
      <header className="border-b border-line p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow text-steel">Tracking number</p>
            <h2
              id="shipment-heading"
              className="mt-2 font-mono text-xl font-semibold tracking-wider text-warm md:text-2xl"
            >
              {shipment.reference}
            </h2>
          </div>
          <StatusBadge status={shipment.status} className="text-sm" />
        </div>

        <div className="mt-8 flex flex-col gap-3 font-display text-lg font-bold text-warm sm:flex-row sm:items-center sm:gap-5 md:text-xl">
          <span>{placeLabel(shipment.origin)}</span>
          <ArrowRight
            aria-label="to"
            className="size-5 shrink-0 text-signal max-sm:rotate-90"
          />
          <span>{placeLabel(shipment.destination)}</span>
        </div>

        <div className="mt-8">
          <Progress shipment={shipment} />
        </div>

        <dl className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="eyebrow text-steel">{f.label}</dt>
              <dd className="mt-1.5 font-mono text-sm text-mist">{f.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid gap-10 p-6 md:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:order-2">
          <div className="lg:sticky lg:top-28">
            <ShipmentMap shipment={shipment} />
          </div>
        </div>
        <div className="space-y-10 lg:order-1">
          <ShipmentDetails shipment={shipment} />
          <section aria-label="Tracking history">
            <h3 className="eyebrow text-steel">Tracking history</h3>
            {shipment.events.length === 0 ? (
              <p className="mt-5 text-sm text-steel-light">
                No movement has been recorded yet. Updates appear here as soon
                as our team scans your shipment.
              </p>
            ) : (
              <ol className="relative mt-6 space-y-0">
                {shipment.events.map((ev, i) => (
                  <li
                    key={`${ev.occurred_at}-${i}`}
                    className="relative grid grid-cols-[1.25rem_1fr] gap-4 pb-8 last:pb-0"
                  >
                    <span aria-hidden className="relative flex justify-center">
                      <span
                        className={cn(
                          "relative z-10 mt-1 size-3 rotate-45",
                          i === 0
                            ? "bg-signal"
                            : "border border-line-bright bg-ink",
                        )}
                      />
                      {i < shipment.events.length - 1 && (
                        <span className="absolute top-5 bottom-[-0.25rem] w-px bg-line-strong" />
                      )}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <p
                          className={cn(
                            "font-semibold",
                            i === 0 ? "text-warm" : "text-mist",
                          )}
                        >
                          {statusGuide[ev.status].label}
                        </p>
                        <time
                          dateTime={ev.occurred_at}
                          className="font-mono text-xs text-steel-light"
                        >
                          {dateTime.format(new Date(ev.occurred_at))}
                        </time>
                      </div>
                      {ev.description && (
                        <p className="mt-1 text-sm text-steel-light">
                          {ev.description}
                        </p>
                      )}
                      {ev.location && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-steel-light">
                          <MapPin className="size-3.5" aria-hidden />
                          {placeLabel(ev.location)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}
