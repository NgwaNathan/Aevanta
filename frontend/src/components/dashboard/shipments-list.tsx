"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormAlert, NativeSelect } from "@/components/forms/fields";
import { statusGuide } from "@/content/tracking";
import { SERVICE_CODES, SHIPMENT_STATUSES } from "@/lib/api/types";
import { staffApi } from "@/lib/staff/api";
import { formatNumber } from "./charts";
import { PageHeader } from "./shell";
import { ShipmentsTable } from "./shipments-table";
import { useStaffQuery } from "./use-staff";

const PAGE_SIZE = 20;
const serviceLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ShipmentsList() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const service = params.get("service") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  if (syncedQ !== q) {
    // URL changed from outside the box (back button, Clear) — follow it.
    setSyncedQ(q);
    setSearch(q);
  }

  const { data, error, loading } = useStaffQuery(
    () => staffApi.shipments({ q, status, service, page }),
    [q, status, service, page],
  );

  function update(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    if (!("page" in next)) sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Debounced search
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => update({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const pages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;
  const filtered = Boolean(q || status || service);

  return (
    <>
      <PageHeader
        eyebrow="Shipments"
        title="All shipments"
        description="Search, filter and open any shipment to update its tracking."
        actions={
          <Button asChild>
            <Link href="/dashboard/shipments/new">
              <Plus aria-hidden /> New shipment
            </Link>
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem_12rem_auto]">
        <label className="relative">
          <span className="sr-only">Search shipments</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-steel"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tracking number, name, email or city"
            className="h-11 pl-10"
          />
        </label>
        <NativeSelect
          aria-label="Status"
          value={status}
          onChange={(e) => update({ status: e.target.value })}
          className="h-11"
        >
          <option value="">All statuses</option>
          <option value="active">Active (not delivered)</option>
          {SHIPMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusGuide[s].label}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Service"
          value={service}
          onChange={(e) => update({ service: e.target.value })}
          className="h-11"
        >
          <option value="">All services</option>
          {SERVICE_CODES.map((s) => (
            <option key={s} value={s}>
              {serviceLabel(s)}
            </option>
          ))}
        </NativeSelect>
        {filtered && (
          <Button
            variant="ghost"
            className="h-11"
            onClick={() => {
              setSearch("");
              router.replace(pathname, { scroll: false });
            }}
          >
            <X aria-hidden /> Clear
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-5">
          <FormAlert>{error}</FormAlert>
        </div>
      )}

      <section
        className="border border-line bg-graphite px-5 py-2 sm:px-6"
        aria-label="Shipments"
      >
        {!data ? (
          !error && (
            <div
              className="flex h-48 items-center justify-center text-steel-light"
              role="status"
            >
              <Loader2
                className="mr-3 size-5 animate-spin text-signal"
                aria-hidden
              />{" "}
              Loading shipments…
            </div>
          )
        ) : (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            <ShipmentsTable
              rows={data.results}
              empty={
                filtered
                  ? "No shipments match these filters."
                  : "No shipments yet."
              }
            />
          </div>
        )}
      </section>

      {data && data.count > 0 && (
        <nav
          aria-label="Pagination"
          className="mt-4 flex items-center justify-between text-sm text-steel-light"
        >
          <p>
            {formatNumber((page - 1) * PAGE_SIZE + 1)}–
            {formatNumber(Math.min(page * PAGE_SIZE, data.count))} of{" "}
            {formatNumber(data.count)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!data.previous}
              onClick={() => update({ page: String(page - 1) })}
            >
              <ChevronLeft aria-hidden /> Prev
            </Button>
            <span className="self-center px-2 tabular-nums">
              {page} / {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!data.next}
              onClick={() => update({ page: String(page + 1) })}
            >
              Next <ChevronRight aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </>
  );
}
