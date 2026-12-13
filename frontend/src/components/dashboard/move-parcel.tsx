"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { LatLngTuple } from "leaflet";
import { Crosshair, Flag, Loader2, MapPin, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CountryOptions,
  Field,
  FormAlert,
  NativeSelect,
} from "@/components/forms/fields";
import {
  RouteMap,
  routeGeometry,
  type RouteShape,
} from "@/components/tracking/shipment-map";
import { statusGuide } from "@/content/tracking";
import {
  SHIPMENT_STATUSES,
  type FieldErrors,
  type ShipmentStatus,
} from "@/lib/api/types";
import { staffApi } from "@/lib/staff/api";
import type { EventInput, StaffShipment } from "@/lib/staff/types";
import { place } from "./shipments-table";
import { useStaffMutation } from "./use-staff";

/** Staff shipment → the shape the shared route map understands (exact, unrounded points). */
function toRouteShape(s: StaffShipment): RouteShape {
  return {
    status: s.status,
    origin: {
      city: s.origin_city,
      country: s.origin_country,
      lat: s.origin_lat,
      lng: s.origin_lng,
    },
    destination: {
      city: s.destination_city,
      country: s.destination_country,
      lat: s.destination_lat,
      lng: s.destination_lng,
    },
    events: s.events.map((e) => ({
      location:
        e.location_lat != null || e.location_city
          ? {
              city: e.location_city,
              country: e.location_country,
              lat: e.location_lat,
              lng: e.location_lng,
            }
          : null,
    })),
  };
}

/** `YYYY-MM-DDTHH:mm` in local time, for <input type="datetime-local">. */
function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

type Values = Omit<EventInput, "location_lat" | "location_lng">;

/**
 * "Move the parcel": pick the new position on the map (or use origin/destination),
 * choose the status, and record the tracking update in one step.
 */
export function MoveParcel({
  shipment,
  onSaved,
}: {
  shipment: StaffShipment;
  onSaved: (s: StaffShipment) => void;
}) {
  const id = useId();
  const mutate = useStaffMutation();
  const shape = useMemo(() => toRouteShape(shipment), [shipment]);
  const geometry = useMemo(() => routeGeometry(shape), [shape]);

  const blank = (status: ShipmentStatus): Values => ({
    status,
    occurred_at: localNow(),
    description: "",
    location_address: "",
    location_city: "",
    location_country: "",
  });
  const [values, setValues] = useState<Values>(() =>
    blank(shipment.status === "created" ? "picked_up" : shipment.status),
  );
  const [point, setPoint] = useState<LatLngTuple | null>(null);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pickSeq = useRef(0);

  const origin: LatLngTuple | null =
    shipment.origin_lat != null && shipment.origin_lng != null
      ? [shipment.origin_lat, shipment.origin_lng]
      : null;
  const destination: LatLngTuple | null =
    shipment.destination_lat != null && shipment.destination_lng != null
      ? [shipment.destination_lat, shipment.destination_lng]
      : null;

  function placeAt(p: LatLngTuple, known?: { city: string; country: string }) {
    const mine = ++pickSeq.current;
    setPoint(p);
    if (known) {
      setLocating(false);
      setValues((v) => ({
        ...v,
        location_city: known.city,
        location_country: known.country,
      }));
      return;
    }
    setLocating(true);
    staffApi.reverseGeocode(p[0], p[1]).then((res) => {
      if (mine !== pickSeq.current) return; // a newer pick superseded this one
      setLocating(false);
      if (res.ok && res.data.country) {
        setValues((v) => ({
          ...v,
          location_city: res.data.city,
          location_country: res.data.country,
        }));
      }
    });
  }

  function clearPoint() {
    pickSeq.current++;
    setPoint(null);
    setLocating(false);
  }

  function onStatus(status: ShipmentStatus) {
    setValues((v) => ({ ...v, status }));
    // Delivered means it's at the destination — place it there unless a point was already picked.
    if (status === "delivered" && destination && !point)
      placeAt(destination, {
        city: shipment.destination_city,
        country: shipment.destination_country,
      });
  }

  const bind = (name: keyof Values) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => setValues((v) => ({ ...v, [name]: e.target.value })),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFormError(null);
    const occurred = new Date(values.occurred_at);
    const res = await mutate(
      staffApi.addEvent(shipment.id, {
        ...values,
        occurred_at: Number.isNaN(occurred.getTime())
          ? values.occurred_at
          : occurred.toISOString(),
        description: values.description.trim(),
        location_city: values.location_city.trim(),
        location_address: values.location_address.trim(),
        location_lat: point ? Number(point[0].toFixed(6)) : null,
        location_lng: point ? Number(point[1].toFixed(6)) : null,
      }),
    );
    setPending(false);
    if (res.ok) {
      setErrors({});
      clearPoint();
      setValues(blank(values.status));
      onSaved(res.data);
      return;
    }
    if (res.result.kind === "validation") {
      setErrors(res.result.errors);
      setFormError(
        res.result.errors.non_field_errors?.[0] ??
          res.result.errors.location_lat?.[0] ??
          "Please fix the highlighted fields.",
      );
    } else setFormError(res.message);
  }

  const nowLabel = statusGuide[shipment.status].label;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <RouteMap
          geometry={geometry}
          fromLabel={shipment.origin_city}
          toLabel={shipment.destination_city}
          nowLabel={nowLabel}
          draft={point}
          onPick={(p) => placeAt(p)}
          ariaLabel={`Route map for ${shipment.reference}. Click the map to set the parcel's new location.`}
          className="aspect-[16/10]"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p
            className="flex w-full items-center gap-2 text-xs text-steel-light"
            aria-live="polite"
          >
            {locating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden />{" "}
                Finding the place…
              </>
            ) : point ? (
              <>
                <MapPin className="size-3.5 text-signal" aria-hidden /> New
                location:{" "}
                {place(values.location_city, values.location_country) ||
                  `${point[0].toFixed(4)}, ${point[1].toFixed(4)}`}
              </>
            ) : (
              <>
                <Crosshair className="size-3.5" aria-hidden /> Click the map to
                move the parcel, or leave it and type a city below.
              </>
            )}
          </p>
          {origin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                placeAt(origin, {
                  city: shipment.origin_city,
                  country: shipment.origin_country,
                })
              }
            >
              <MapPin aria-hidden />
              At origin
            </Button>
          )}
          {destination && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                placeAt(destination, {
                  city: shipment.destination_city,
                  country: shipment.destination_country,
                })
              }
            >
              <Flag aria-hidden />
              At destination
            </Button>
          )}
          {point && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearPoint}
            >
              <X aria-hidden />
              Clear
            </Button>
          )}
        </div>
      </div>

      {formError && <FormAlert>{formError}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={`${id}-status`}
          label="New status"
          error={errors.status?.[0]}
          hint={statusGuide[values.status].meaning}
        >
          <NativeSelect
            {...bind("status")}
            onChange={(e) => onStatus(e.target.value as ShipmentStatus)}
            aria-describedby={
              errors.status ? `${id}-status-error` : `${id}-status-hint`
            }
          >
            {SHIPMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {statusGuide[st].label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field
          id={`${id}-occurred_at`}
          label="Date & time"
          error={errors.occurred_at?.[0]}
        >
          <Input
            {...bind("occurred_at")}
            type="datetime-local"
            className="[color-scheme:dark]"
          />
        </Field>
        <Field
          id={`${id}-location_city`}
          label="City"
          optional
          error={errors.location_city?.[0]}
        >
          <Input {...bind("location_city")} autoComplete="off" />
        </Field>
        <Field
          id={`${id}-location_country`}
          label="Country"
          optional
          error={errors.location_country?.[0]}
        >
          <NativeSelect {...bind("location_country")}>
            <CountryOptions />
          </NativeSelect>
        </Field>
        <Field
          id={`${id}-location_address`}
          label="Facility / address"
          optional
          error={errors.location_address?.[0]}
          className="sm:col-span-2"
        >
          <Input
            {...bind("location_address")}
            autoComplete="off"
            placeholder="e.g. AEVANTA Hub, Terminal 3"
          />
        </Field>
        <Field
          id={`${id}-description`}
          label="Note shown to the customer"
          optional
          error={errors.description?.[0]}
          className="sm:col-span-2"
        >
          <Textarea
            {...bind("description")}
            rows={2}
            placeholder="e.g. Departed sorting facility"
          />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || locating}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Plus aria-hidden />
          )}
          {pending ? "Saving…" : point ? "Move parcel & update" : "Add update"}
        </Button>
      </div>
    </form>
  );
}
