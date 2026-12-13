"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Loader2,
  Package,
  Plus,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/forms/fields";
import { ArrowLink } from "@/components/site/arrow-link";
import { staffApi } from "@/lib/staff/api";
import {
  BarList,
  ChartCard,
  DataTable,
  Delta,
  formatNumber,
  Legend,
  StatTile,
  TimeSeriesChart,
} from "./charts";
import { PageHeader } from "./shell";
import { countryName, ShipmentsTable } from "./shipments-table";
import { useStaffQuery } from "./use-staff";
import { useAuth } from "./auth";

const RANGES = [7, 30, 90] as const;
const SERIES = [
  {
    key: "created" as const,
    label: "Created",
    color: "var(--color-chart-1)",
    area: true,
  },
  {
    key: "delivered" as const,
    label: "Delivered",
    color: "var(--color-chart-2)",
  },
];

export function Overview() {
  const { user } = useAuth();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const { data, error, loading } = useStaffQuery(
    () => staffApi.stats(days),
    [days],
  );
  const period = `previous ${days} days`;

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${user?.name.split(" ")[0] ?? ""}`}
        description="Shipment activity across the AEVANTA network."
        actions={
          <Button asChild>
            <Link href="/dashboard/shipments/new">
              <Plus aria-hidden /> New shipment
            </Link>
          </Button>
        }
      />

      {/* Filter row — scopes everything below */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div
          role="radiogroup"
          aria-label="Date range"
          className="inline-flex border border-line-strong bg-ink p-0.5"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              role="radio"
              aria-checked={days === r}
              onClick={() => setDays(r)}
              className={cn(
                "px-3.5 py-1.5 text-xs font-semibold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-signal",
                days === r
                  ? "bg-signal text-obsidian"
                  : "text-steel-light hover:text-warm",
              )}
            >
              Last {r} days
            </button>
          ))}
        </div>
        {loading && data && (
          <Loader2
            className="size-4 animate-spin text-steel"
            aria-label="Updating"
          />
        )}
      </div>

      {error && (
        <div className="mb-6">
          <FormAlert>{error}</FormAlert>
        </div>
      )}

      {!data ? (
        !error && (
          <div
            className="flex h-64 items-center justify-center text-steel-light"
            role="status"
          >
            <Loader2
              className="mr-3 size-5 animate-spin text-signal"
              aria-hidden
            />{" "}
            Loading overview…
          </div>
        )
      ) : (
        <div
          className={cn(
            "space-y-6 transition-opacity",
            loading && "opacity-60",
          )}
        >
          {/* Hero + tiles */}
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr] xl:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
            <div className="relative overflow-hidden border border-line bg-graphite p-6 lg:row-span-2 xl:row-span-1">
              <span
                aria-hidden
                className="absolute -right-6 bottom-0 h-full w-3 origin-bottom -skew-x-[26.4deg] bg-signal"
              />
              <p className="text-sm text-steel-light">
                Shipments created · last {days} days
              </p>
              <p className="mt-3 font-sans text-6xl font-semibold tracking-tight text-warm">
                {formatNumber(data.kpis.created_in_range)}
              </p>
              <div className="mt-3">
                <Delta
                  current={data.kpis.created_in_range}
                  previous={data.kpis.created_prev_range}
                  period={period}
                />
              </div>
            </div>
            <StatTile
              label="Active shipments"
              value={data.kpis.active}
              icon={Truck}
              footer={<p className="text-xs text-steel">Not yet delivered</p>}
            />
            <StatTile
              label="Delivered"
              value={data.kpis.delivered}
              icon={CheckCircle2}
              footer={<p className="text-xs text-steel">All time</p>}
            />
            <StatTile
              label="Exceptions"
              value={data.kpis.exceptions}
              icon={AlertTriangle}
              tone={data.kpis.exceptions > 0 ? "attention" : "default"}
              footer={
                data.kpis.exceptions > 0 ? (
                  <Link
                    href="/dashboard/shipments?status=exception"
                    className="text-xs text-signal hover:underline"
                  >
                    Review exceptions
                  </Link>
                ) : (
                  <p className="text-xs text-steel">Nothing needs attention</p>
                )
              }
            />
            <StatTile
              label="Open enquiries"
              value={
                data.kpis.open_rate_requests + data.kpis.unhandled_messages
              }
              icon={Inbox}
              footer={
                <Link
                  href="/dashboard/enquiries"
                  className="text-xs text-signal hover:underline"
                >
                  {data.kpis.open_rate_requests} rate ·{" "}
                  {data.kpis.unhandled_messages} messages
                </Link>
              }
            />
          </div>

          {/* Time series */}
          <ChartCard
            title="Shipments over time"
            subtitle={`Created and delivered per day · last ${days} days`}
            legend={
              <Legend
                items={SERIES.map((s) => ({ label: s.label, color: s.color }))}
              />
            }
            table={
              <DataTable
                columns={[
                  { label: "Date" },
                  { label: "Created", numeric: true },
                  { label: "Delivered", numeric: true },
                ]}
                rows={[...data.series]
                  .reverse()
                  .map((d) => [d.date, d.created, d.delivered])}
              />
            }
          >
            <TimeSeriesChart
              data={data.series}
              series={SERIES}
              label={`Shipments created and delivered per day over the last ${days} days`}
            />
          </ChartCard>

          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
            <ChartCard
              title="Current status"
              subtitle="All shipments by latest tracking status"
              table={
                <DataTable
                  columns={[
                    { label: "Status" },
                    { label: "Shipments", numeric: true },
                  ]}
                  rows={data.by_status.map((s) => [s.label, s.count])}
                />
              }
            >
              <BarList
                label="Shipments by status"
                rows={data.by_status.map((s) => ({
                  key: s.status,
                  label: s.label,
                  value: s.count,
                }))}
              />
            </ChartCard>
            <ChartCard
              title="By service"
              subtitle={`Shipments created · last ${days} days`}
              table={
                <DataTable
                  columns={[
                    { label: "Service" },
                    { label: "Shipments", numeric: true },
                  ]}
                  rows={data.by_service.map((s) => [s.label, s.count])}
                />
              }
            >
              <BarList
                label="Shipments by service"
                rows={data.by_service.map((s) => ({
                  key: s.service,
                  label: s.label.replace(/^AEVANTA\s+/, ""),
                  value: s.count,
                }))}
              />
            </ChartCard>
            <ChartCard
              title="Top routes"
              subtitle={`Origin → destination · last ${days} days`}
              table={
                <DataTable
                  columns={[
                    { label: "Origin" },
                    { label: "Destination" },
                    { label: "Shipments", numeric: true },
                  ]}
                  rows={data.top_routes.map((r) => [
                    countryName(r.origin),
                    countryName(r.destination),
                    r.count,
                  ])}
                />
              }
            >
              {data.top_routes.length ? (
                <BarList
                  label="Top routes"
                  rows={data.top_routes.map((r) => ({
                    key: `${r.origin}-${r.destination}`,
                    label: `${r.origin} → ${r.destination}`,
                    hint: `${countryName(r.origin)} → ${countryName(r.destination)}`,
                    value: r.count,
                  }))}
                />
              ) : (
                <p className="py-6 text-sm text-steel-light">
                  No shipments in this period.
                </p>
              )}
            </ChartCard>
          </div>

          <section
            className="min-w-0 border border-line bg-graphite p-5 sm:p-6"
            aria-labelledby="recent-heading"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id="recent-heading"
                className="flex items-center gap-2 font-display text-base font-bold text-warm"
              >
                <Package className="size-4 text-signal" aria-hidden /> Recent
                shipments
              </h2>
              <ArrowLink href="/dashboard/shipments" className="text-xs">
                View all
              </ArrowLink>
            </div>
            <div className="mt-3">
              <ShipmentsTable
                rows={data.recent}
                empty={
                  <>
                    No shipments yet.{" "}
                    <Link
                      href="/dashboard/shipments/new"
                      className="text-signal hover:underline"
                    >
                      Create the first one
                    </Link>
                    .
                  </>
                }
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
