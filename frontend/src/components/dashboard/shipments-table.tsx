"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/tracking/status-badge";
import type { ShipmentListItem } from "@/lib/staff/types";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => {
  try {
    return code ? (regionNames.of(code) ?? code) : "";
  } catch {
    return code;
  }
};

/** Label-style locality: "Homestead, FL 33032, United States". */
export const locality = (
  city: string,
  region: string,
  postal: string,
  country: string,
) =>
  [
    [city, [region, postal].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", "),
    countryName(country),
  ]
    .filter(Boolean)
    .join(", ");

export const place = (city: string, country: string) =>
  [city, countryName(country)].filter(Boolean).join(", ");

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) =>
  dateTimeFmt.format(new Date(iso));

export function ShipmentsTable({
  rows,
  empty = "No shipments yet.",
}: {
  rows: ShipmentListItem[];
  empty?: React.ReactNode;
}) {
  if (!rows.length)
    return (
      <p className="py-10 text-center text-sm text-steel-light">{empty}</p>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-line-strong text-xs text-steel">
            <th scope="col" className="py-3 pr-4 font-medium">
              Tracking number
            </th>
            <th scope="col" className="py-3 pr-4 font-medium">
              Route
            </th>
            <th scope="col" className="py-3 pr-4 font-medium">
              Recipient
            </th>
            <th scope="col" className="py-3 pr-4 font-medium">
              Service
            </th>
            <th scope="col" className="py-3 pr-4 font-medium">
              Status
            </th>
            <th scope="col" className="py-3 pr-4 font-medium">
              Created
            </th>
            <th scope="col" className="w-8 py-3">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.id}
              className="group/row relative border-b border-line/70 transition-colors last:border-0 hover:bg-white/[0.025]"
            >
              <td className="py-3.5 pr-4 whitespace-nowrap">
                <Link
                  href={`/dashboard/shipments/${s.id}`}
                  className="font-mono text-[13px] tracking-wide text-warm after:absolute after:inset-0 hover:text-signal focus-visible:outline-2 focus-visible:outline-signal"
                >
                  {s.reference}
                </Link>
              </td>
              <td className="py-3.5 pr-4 text-mist">
                <span className="whitespace-nowrap">
                  {s.origin_city}, {s.origin_country}
                </span>
                <span className="mx-1.5 text-steel">→</span>
                <span className="whitespace-nowrap">
                  {s.destination_city}, {s.destination_country}
                </span>
              </td>
              <td className="max-w-40 truncate py-3.5 pr-4 text-mist">
                {s.recipient_name || "—"}
              </td>
              <td className="py-3.5 pr-4 whitespace-nowrap text-steel-light">
                {s.service_display.replace(/^AEVANTA\s+/, "")}
              </td>
              <td className="py-3.5 pr-4">
                <StatusBadge status={s.status} className="whitespace-nowrap" />
              </td>
              <td className="py-3.5 pr-4 whitespace-nowrap text-steel-light tabular-nums">
                {formatDate(s.created_at)}
              </td>
              <td className="py-3.5 text-steel group-hover/row:text-signal">
                <ArrowRight className="size-4" aria-hidden />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
