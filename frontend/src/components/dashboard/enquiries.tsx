"use client";

import { useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormAlert, NativeSelect } from "@/components/forms/fields";
import { staffApi } from "@/lib/staff/api";
import type {
  Paginated,
  RateRequestState,
  StaffContactMessage,
  StaffRateRequest,
} from "@/lib/staff/types";
import { cn } from "@/lib/utils";
import { PageHeader } from "./shell";
import { formatDateTime, place } from "./shipments-table";
import { useStaffMutation, useStaffQuery } from "./use-staff";

const STATES: { value: RateRequestState; label: string }[] = [
  { value: "new", label: "New" },
  { value: "quoted", label: "Quoted" },
  { value: "closed", label: "Closed" },
];

const PAGE_SIZE = 20;

export function Enquiries() {
  const [tab, setTab] = useState<"quotes" | "messages">("quotes");
  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Enquiries"
        description="Quote requests and contact messages from the website."
      />
      <div
        role="tablist"
        aria-label="Enquiry type"
        className="mb-6 flex gap-1 border-b border-line"
      >
        {(
          [
            ["quotes", "Quote requests"],
            ["messages", "Contact messages"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px border-b-2 px-4 py-3 text-sm font-semibold transition-colors",
              tab === key
                ? "border-signal text-warm"
                : "border-transparent text-steel-light hover:text-warm",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "quotes" ? <RateRequests /> : <ContactMessages />}
      </div>
    </>
  );
}

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="flex items-center gap-3 text-sm text-steel-light">
      {label}
      <NativeSelect
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-44"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

function Pager<T>({
  data,
  page,
  setPage,
}: {
  data: Paginated<T> | null;
  page: number;
  setPage: (p: number) => void;
}) {
  if (!data || data.count <= PAGE_SIZE) return null;
  const pages = Math.ceil(data.count / PAGE_SIZE);
  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex items-center justify-between text-sm text-steel-light"
    >
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          disabled={!data.previous}
          onClick={() => setPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          disabled={!data.next}
          onClick={() => setPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

function Contact({ email, phone }: { email: string; phone: string }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <a
        href={`mailto:${email}`}
        className="inline-flex items-center gap-1.5 text-signal hover:underline"
      >
        <Mail className="size-3.5" aria-hidden />
        {email}
      </a>
      {phone && (
        <a
          href={`tel:${phone}`}
          className="inline-flex items-center gap-1.5 text-steel-light hover:text-warm"
        >
          <Phone className="size-3.5" aria-hidden />
          {phone}
        </a>
      )}
    </div>
  );
}

function RateRequests() {
  const [state, setState] = useState("new");
  const [page, setPage] = useState(1);
  const mutate = useStaffMutation();
  const [err, setErr] = useState<string | null>(null);
  const { data, setData, error, loading } = useStaffQuery(
    () => staffApi.rateRequests({ state, page }),
    [state, page],
  );

  async function update(r: StaffRateRequest, next: RateRequestState) {
    const res = await mutate(staffApi.setRateRequestState(r.id, next));
    if (!res.ok) return setErr(res.message);
    setErr(null);
    setData(
      (d) =>
        d && {
          ...d,
          results: d.results.map((x) => (x.id === r.id ? res.data : x)),
        },
    );
  }

  return (
    <div className={cn("transition-opacity", loading && data && "opacity-60")}>
      <div className="mb-5">
        <Filter
          label="Status"
          value={state}
          onChange={(v) => {
            setState(v);
            setPage(1);
          }}
          options={[
            ["new", "New"],
            ["quoted", "Quoted"],
            ["closed", "Closed"],
            ["", "All"],
          ]}
        />
      </div>
      {(err || error) && (
        <div className="mb-5">
          <FormAlert>{err || error}</FormAlert>
        </div>
      )}
      {data && !data.results.length && (
        <p className="border border-line bg-graphite py-14 text-center text-sm text-steel-light">
          No quote requests here.
        </p>
      )}
      <ul className="space-y-3">
        {data?.results.map((r) => (
          <li
            key={r.id}
            className="grid gap-4 border border-line bg-graphite p-5 lg:grid-cols-[1fr_auto]"
          >
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="font-semibold text-warm">{r.name}</p>
                <span className="font-mono text-xs text-steel">
                  {r.reference}
                </span>
                <span className="text-xs text-steel">
                  {formatDateTime(r.created_at)}
                </span>
              </div>
              <p className="text-sm text-mist">
                {place(r.origin_city, r.origin_country)} →{" "}
                {place(r.destination_city, r.destination_country)}
              </p>
              <p className="text-xs text-steel-light">
                {[
                  r.service_display || "Any service",
                  `${Number(r.weight_kg)} kg`,
                  r.parcel_size_display,
                  r.quantity && `${r.quantity} pcs`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {r.notes && (
                <p className="text-sm whitespace-pre-line text-steel-light">
                  {r.notes}
                </p>
              )}
              <Contact email={r.email} phone={r.phone} />
            </div>
            <label className="flex items-center gap-3 self-start text-xs text-steel">
              <span className="sr-only">Status for {r.reference}</span>
              <NativeSelect
                value={r.state}
                onChange={(e) => update(r, e.target.value as RateRequestState)}
                className="h-10 w-36"
              >
                {STATES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </li>
        ))}
      </ul>
      <Pager data={data} page={page} setPage={setPage} />
    </div>
  );
}

function ContactMessages() {
  const [handled, setHandled] = useState("false");
  const [page, setPage] = useState(1);
  const mutate = useStaffMutation();
  const [err, setErr] = useState<string | null>(null);
  const { data, setData, error, loading } = useStaffQuery(
    () => staffApi.contactMessages({ handled, page }),
    [handled, page],
  );

  async function toggle(m: StaffContactMessage) {
    const res = await mutate(staffApi.setMessageHandled(m.id, !m.handled));
    if (!res.ok) return setErr(res.message);
    setErr(null);
    setData(
      (d) =>
        d && {
          ...d,
          results: d.results.map((x) => (x.id === m.id ? res.data : x)),
        },
    );
  }

  return (
    <div className={cn("transition-opacity", loading && data && "opacity-60")}>
      <div className="mb-5">
        <Filter
          label="Show"
          value={handled}
          onChange={(v) => {
            setHandled(v);
            setPage(1);
          }}
          options={[
            ["false", "Open"],
            ["true", "Handled"],
            ["", "All"],
          ]}
        />
      </div>
      {(err || error) && (
        <div className="mb-5">
          <FormAlert>{err || error}</FormAlert>
        </div>
      )}
      {data && !data.results.length && (
        <p className="border border-line bg-graphite py-14 text-center text-sm text-steel-light">
          No messages here.
        </p>
      )}
      <ul className="space-y-3">
        {data?.results.map((m) => (
          <li
            key={m.id}
            className={cn(
              "grid gap-4 border border-line bg-graphite p-5 lg:grid-cols-[1fr_auto]",
              m.handled && "opacity-70",
            )}
          >
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="font-semibold text-warm">
                  {m.name}
                  {m.company && (
                    <span className="font-normal text-steel-light">
                      {" "}
                      · {m.company}
                    </span>
                  )}
                </p>
                <span className="rounded-sm border border-line-bright px-2 py-0.5 text-[0.65rem] font-semibold tracking-[0.12em] text-mist uppercase">
                  {m.topic_display}
                </span>
                <span className="font-mono text-xs text-steel">
                  {m.reference}
                </span>
                <span className="text-xs text-steel">
                  {formatDateTime(m.created_at)}
                </span>
              </div>
              <p className="text-sm whitespace-pre-line text-mist">
                {m.message}
              </p>
              <Contact email={m.email} phone={m.phone} />
            </div>
            <Button
              variant={m.handled ? "ghost" : "secondary"}
              size="sm"
              onClick={() => toggle(m)}
              className="self-start"
            >
              {m.handled ? (
                <>
                  <RotateCcw aria-hidden />
                  Reopen
                </>
              ) : (
                <>
                  <Check aria-hidden />
                  Mark handled
                </>
              )}
            </Button>
          </li>
        ))}
      </ul>
      <Pager data={data} page={page} setPage={setPage} />
    </div>
  );
}
