"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/forms/fields";
import { StatusBadge } from "@/components/tracking/status-badge";
import { staffApi } from "@/lib/staff/api";
import type { StaffEvent } from "@/lib/staff/types";
import { cn } from "@/lib/utils";
import { CustomerEmail } from "./customer-email";
import { MoveParcel } from "./move-parcel";
import { PageHeader } from "./shell";
import { ShipmentForm } from "./shipment-form";
import { formatDateTime, locality, place } from "./shipments-table";
import { useStaffMutation, useStaffQuery } from "./use-staff";

const SIZE_LABELS: Record<string, string> = {
  envelope: "Envelope",
  small: "Small box",
  medium: "Medium box",
  large: "Large box",
  pallet: "Pallet",
};

function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn("border border-line bg-graphite", className)}
      aria-label={title}
    >
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="font-display text-sm font-bold tracking-wide text-warm uppercase">
          {title}
        </h2>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-steel">{label}</dt>
      <dd className="mt-1 text-sm break-words text-mist">
        {children || <span className="text-steel">—</span>}
      </dd>
    </div>
  );
}

export function ShipmentDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const justCreated = search.get("created") === "1";
  const emailed = (search.get("emailed") ?? "").split(",").filter(Boolean);
  const emailNote = !justCreated
    ? ""
    : !emailed.length
      ? " No email address was given, so no email was sent."
      : search.get("delivery") === "console"
        ? " The label email is ready, but the email service isn't connected yet — it was printed to the server log instead of sent."
        : ` The label and tracking link were emailed to the ${emailed.join(" and ")}.`;
  const mutate = useStaffMutation();
  const {
    data: s,
    setData,
    error,
    loading,
  } = useStaffQuery(() => staffApi.shipment(id), [id]);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!s) {
    return (
      <div className="py-24 text-center text-sm text-steel-light">
        {loading ? (
          <Loader2
            className="mx-auto size-5 animate-spin text-steel"
            aria-label="Loading shipment"
          />
        ) : (
          error
        )}
        {!loading && (
          <p className="mt-4">
            <Link
              href="/dashboard/shipments"
              className="text-signal hover:underline"
            >
              Back to shipments
            </Link>
          </p>
        )}
      </div>
    );
  }

  async function onDelete() {
    if (
      !s ||
      !window.confirm(
        `Delete shipment ${s.reference}? Its tracking history is removed and the tracking number stops working.`,
      )
    )
      return;
    setDeleting(true);
    const res = await mutate(staffApi.deleteShipment(s.id));
    setDeleting(false);
    if (res.ok) router.replace("/dashboard/shipments");
    else setActionError(res.message);
  }

  async function onDeleteEvent(ev: StaffEvent) {
    if (
      !s ||
      !window.confirm(
        `Remove the “${ev.status_display}” update from ${formatDateTime(ev.occurred_at)}?`,
      )
    )
      return;
    const res = await mutate(staffApi.deleteEvent(s.id, ev.id));
    if (res.ok) setData(res.data);
    else setActionError(res.message);
  }

  return (
    <>
      <PageHeader
        eyebrow="Shipment"
        title={
          <span className="font-mono tracking-tight normal-case">
            {s.reference}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={s.status} />
            <span>
              {place(s.origin_city, s.origin_country)} →{" "}
              {place(s.destination_city, s.destination_country)}
            </span>
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/shipments/${s.id}/label`}>
                <Printer aria-hidden />
                Print label
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href={`/tracking?ref=${encodeURIComponent(s.reference)}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink aria-hidden />
                Public tracking
              </a>
            </Button>
            {!editing && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditing(true)}
              >
                <Pencil aria-hidden />
                Edit
              </Button>
            )}
            <Button
              variant="destructive"
              size="sm"
              onClick={onDelete}
              disabled={deleting}
            >
              {deleting ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Trash2 aria-hidden />
              )}
              Delete
            </Button>
          </>
        }
      />

      {justCreated && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 border border-success/40 border-l-2 border-l-success bg-success/10 px-4 py-3 text-sm text-warm"
        >
          <CheckCircle2
            className="mt-0.5 size-4 shrink-0 text-success"
            aria-hidden
          />
          <p>
            Shipment created. Tracking number{" "}
            <span className="font-mono font-semibold">{s.reference}</span> and
            its barcode are ready.{emailNote}
          </p>
        </div>
      )}
      {actionError && (
        <div className="mb-6">
          <FormAlert>{actionError}</FormAlert>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] [&>*]:min-w-0">
        {editing ? (
          <Panel
            title="Edit shipment"
            action={
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setEditing(false)}
                aria-label="Close editor"
              >
                <X aria-hidden />
              </Button>
            }
          >
            <ShipmentForm
              mode="edit"
              shipment={s}
              onSaved={(next) => {
                setData(next);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          </Panel>
        ) : (
          <div className="space-y-6">
            <Panel title="Barcode">
              <div className="bg-white px-4 pt-4 pb-3 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated SVG from the staff API */}
                <img
                  src={staffApi.barcodeUrl(s.id)}
                  alt={`Code 128 barcode for ${s.reference}`}
                  className="mx-auto h-20 w-full max-w-sm object-contain"
                />
                <p className="mt-2 font-mono text-sm font-semibold tracking-[0.2em] text-obsidian">
                  {s.reference}
                </p>
              </div>
              <p className="mt-3 text-xs text-steel-light">
                Code 128 · scans to the tracking number. Customers track at
                aevanta.com/tracking.
              </p>
            </Panel>

            <Panel title="Customer email">
              <CustomerEmail shipment={s} />
            </Panel>

            <Panel title="Details">
              <dl className="grid gap-5 sm:grid-cols-2">
                <Detail label="Service">{s.service_display}</Detail>
                <Detail label="Created">
                  {formatDateTime(s.created_at)}
                  {s.created_by ? ` · ${s.created_by}` : ""}
                </Detail>
                <Detail label="Sender">
                  {s.sender_name}
                  {[s.sender_email, s.sender_phone].filter(Boolean).map((x) => (
                    <span key={x} className="block text-steel-light">
                      {x}
                    </span>
                  ))}
                </Detail>
                <Detail label="Pickup address">
                  <span className="whitespace-pre-line">
                    {s.pickup_address}
                  </span>
                  <span className="block">
                    {locality(
                      s.origin_city,
                      s.origin_region,
                      s.origin_postal_code,
                      s.origin_country,
                    )}
                  </span>
                </Detail>
                <Detail label="Recipient">
                  {s.recipient_name}
                  {[s.recipient_email, s.recipient_phone]
                    .filter(Boolean)
                    .map((x) => (
                      <span key={x} className="block text-steel-light">
                        {x}
                      </span>
                    ))}
                </Detail>
                <Detail label="Delivery address">
                  <span className="whitespace-pre-line">
                    {s.recipient_address}
                  </span>
                  <span className="block">
                    {locality(
                      s.destination_city,
                      s.destination_region,
                      s.destination_postal_code,
                      s.destination_country,
                    )}
                  </span>
                </Detail>
                <Detail label="Contents">{s.contents}</Detail>
                <Detail label="Package">
                  {[
                    `${s.pieces} ${s.pieces === 1 ? "piece" : "pieces"}`,
                    s.weight_kg && `${Number(s.weight_kg)} kg`,
                    s.parcel_size && SIZE_LABELS[s.parcel_size],
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Detail>
              </dl>
              {s.internal_notes && (
                <div className="mt-5 border-t border-line pt-4">
                  <p className="text-xs text-steel">Internal notes</p>
                  <p className="mt-1 text-sm whitespace-pre-line text-mist">
                    {s.internal_notes}
                  </p>
                </div>
              )}
            </Panel>
          </div>
        )}

        <div className="space-y-6">
          <Panel title="Move parcel & update status">
            <MoveParcel key={s.id} shipment={s} onSaved={setData} />
          </Panel>
          <Panel title={`Tracking history (${s.events.length})`}>
            <Timeline events={s.events} onDelete={onDeleteEvent} />
          </Panel>
        </div>
      </div>
    </>
  );
}

function Timeline({
  events,
  onDelete,
}: {
  events: StaffEvent[];
  onDelete: (e: StaffEvent) => void;
}) {
  if (!events.length)
    return (
      <p className="text-sm text-steel-light">
        No updates yet. Add the first one above.
      </p>
    );
  return (
    <ol className="relative">
      {events.map((ev, i) => {
        const latest = i === 0;
        return (
          <li
            key={ev.id}
            className="group relative grid grid-cols-[1.25rem_1fr_auto] gap-x-4 pb-6 last:pb-0"
          >
            {i < events.length - 1 && (
              <span
                aria-hidden
                className="absolute top-5 bottom-0 left-[0.5625rem] w-px bg-line-strong"
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative mt-1 size-2.5 justify-self-center rounded-full ring-2 ring-graphite",
                latest ? "bg-signal" : "bg-line-bright",
              )}
            />
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-semibold",
                  latest ? "text-warm" : "text-mist",
                )}
              >
                {ev.status_display}
              </p>
              <p className="mt-0.5 text-xs text-steel-light">
                {formatDateTime(ev.occurred_at)}
                {(ev.location_city || ev.location_country) &&
                  ` · ${place(ev.location_city, ev.location_country)}`}
              </p>
              {ev.location_address && (
                <p className="mt-1 text-xs text-steel">{ev.location_address}</p>
              )}
              {ev.description && (
                <p className="mt-1.5 text-sm text-mist">{ev.description}</p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(ev)}
              aria-label={`Remove ${ev.status_display} update`}
              className="text-steel opacity-60 group-hover:opacity-100 hover:text-error focus-visible:opacity-100"
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        );
      })}
    </ol>
  );
}
