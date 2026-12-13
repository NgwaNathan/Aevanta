"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { SYMBOL_PATHS } from "@/components/brand/monogram";
import { Button } from "@/components/ui/button";
import { staffApi } from "@/lib/staff/api";
import { formatDate, locality } from "./shipments-table";
import { useStaffQuery } from "./use-staff";

const SIZE_LABELS: Record<string, string> = {
  envelope: "Envelope",
  small: "Small box",
  medium: "Medium box",
  large: "Large box",
  pallet: "Pallet",
};

/** 4×6 in shipping label, printed from the browser. */
export function ShipmentLabel() {
  const { id } = useParams<{ id: string }>();
  const {
    data: s,
    error,
    loading,
  } = useStaffQuery(() => staffApi.shipment(id), [id]);

  if (!s) {
    return (
      <div className="py-24 text-center text-sm text-steel-light">
        {loading ? (
          <Loader2
            className="mx-auto size-5 animate-spin"
            aria-label="Loading label"
          />
        ) : (
          error
        )}
      </div>
    );
  }

  return (
    <>
      <style>{`@page { size: 4in 6in; margin: 0; } @media print { html, body { background: #fff !important; } }`}</style>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/dashboard/shipments/${s.id}`}>
            <ArrowLeft aria-hidden />
            Back to shipment
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden />
          Print label
        </Button>
      </div>

      <article
        aria-label={`Shipping label ${s.reference}`}
        className="mx-auto flex h-[6in] w-[4in] flex-col bg-white text-obsidian shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] print:shadow-none"
      >
        <header className="flex items-center justify-between bg-obsidian px-4 py-3 [print-color-adjust:exact]">
          <div className="flex items-center gap-2.5">
            <svg viewBox="8 12 124 76" className="h-6 w-auto" aria-hidden>
              <path d={SYMBOL_PATHS.left} fill="#F5F3EF" />
              <path d={SYMBOL_PATHS.right} fill="#FF6A00" />
              <path d={SYMBOL_PATHS.swoosh} fill="#FF6A00" />
            </svg>
            <span className="font-display text-[0.95rem] leading-none font-extrabold tracking-tight text-warm italic">
              AEVANT<span className="text-signal">A</span>
              <span className="mt-0.5 block text-[0.45rem] font-semibold tracking-[0.42em] not-italic">
                LOGISTICS
              </span>
            </span>
          </div>
          <span className="bg-signal px-2 py-1 font-display text-[0.65rem] font-extrabold tracking-[0.14em] text-obsidian uppercase">
            {s.service_display.replace(/^AEVANTA\s+/i, "")}
          </span>
        </header>

        <div className="grid grid-cols-2 border-b-2 border-obsidian text-[0.7rem] leading-snug">
          <div className="border-r border-obsidian/30 p-3">
            <p className="text-[0.55rem] font-bold tracking-[0.18em] text-obsidian/60 uppercase">
              From
            </p>
            <p className="mt-1 font-semibold">{s.sender_name}</p>
            {s.pickup_address && (
              <p className="whitespace-pre-line">{s.pickup_address}</p>
            )}
            <p>
              {locality(
                s.origin_city,
                s.origin_region,
                s.origin_postal_code,
                s.origin_country,
              )}
            </p>
            {s.sender_phone && <p>{s.sender_phone}</p>}
          </div>
          <div className="p-3">
            <p className="text-[0.55rem] font-bold tracking-[0.18em] text-obsidian/60 uppercase">
              Ship date
            </p>
            <p className="mt-1 font-semibold">{formatDate(s.created_at)}</p>
            <p className="mt-2 text-[0.55rem] font-bold tracking-[0.18em] text-obsidian/60 uppercase">
              Package
            </p>
            <p className="mt-1">
              {s.pieces} {s.pieces === 1 ? "piece" : "pieces"}
              {s.weight_kg && ` · ${Number(s.weight_kg)} kg`}
            </p>
            {s.parcel_size && <p>{SIZE_LABELS[s.parcel_size]}</p>}
          </div>
        </div>

        <div className="flex-1 border-b-2 border-obsidian p-4">
          <p className="text-[0.6rem] font-bold tracking-[0.18em] text-obsidian/60 uppercase">
            Ship to
          </p>
          <p className="mt-1.5 font-display text-lg leading-tight font-extrabold uppercase">
            {s.recipient_name}
          </p>
          {s.recipient_address && (
            <p className="mt-1 text-sm leading-snug whitespace-pre-line">
              {s.recipient_address}
            </p>
          )}
          <p className="mt-1 text-sm font-semibold uppercase">
            {locality(
              s.destination_city,
              s.destination_region,
              s.destination_postal_code,
              s.destination_country,
            )}
          </p>
          {s.recipient_phone && (
            <p className="mt-1 text-sm">{s.recipient_phone}</p>
          )}
          {s.contents && (
            <p className="mt-3 text-[0.65rem] text-obsidian/70">
              Contents: {s.contents}
            </p>
          )}
        </div>

        <div className="px-4 pt-4 pb-3 text-center">
          <p className="text-[0.55rem] font-bold tracking-[0.18em] text-obsidian/60 uppercase">
            Tracking number
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- authenticated SVG from the staff API */}
          <img
            src={staffApi.barcodeUrl(s.id)}
            alt={`Barcode ${s.reference}`}
            className="mx-auto mt-2 h-20 w-full object-contain"
          />
          <p className="mt-1.5 font-mono text-base font-bold tracking-[0.22em]">
            {s.reference}
          </p>
          <p className="mt-1.5 text-[0.6rem] text-obsidian/60">
            Track at aevanta.com/tracking
          </p>
        </div>
        <div
          aria-hidden
          className="clip-brand-bottom-left h-2 bg-signal [print-color-adjust:exact]"
        />
      </article>
    </>
  );
}
