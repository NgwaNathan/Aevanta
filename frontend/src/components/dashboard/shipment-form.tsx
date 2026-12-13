"use client";

import { useId, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CountryOptions,
  describedBy,
  Field,
  FormAlert,
  NativeSelect,
} from "@/components/forms/fields";
import { PARCEL_SIZES, SERVICE_CODES } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/api/types";
import { staffApi } from "@/lib/staff/api";
import type {
  ParsedAddress,
  ShipmentInput,
  StaffShipment,
} from "@/lib/staff/types";
import { AddressPaste } from "./address-paste";
import { useStaffMutation } from "./use-staff";

/** Form fields for one party. The party's city/country is also the shipment's origin/destination. */
type PartyKeys = {
  name: keyof ShipmentInput;
  email: keyof ShipmentInput;
  phone: keyof ShipmentInput;
  street: keyof ShipmentInput;
  city: keyof ShipmentInput;
  region: keyof ShipmentInput;
  postal_code: keyof ShipmentInput;
  country: keyof ShipmentInput;
};

const SENDER: PartyKeys = {
  name: "sender_name",
  email: "sender_email",
  phone: "sender_phone",
  street: "pickup_address",
  city: "origin_city",
  region: "origin_region",
  postal_code: "origin_postal_code",
  country: "origin_country",
};

const RECIPIENT: PartyKeys = {
  name: "recipient_name",
  email: "recipient_email",
  phone: "recipient_phone",
  street: "recipient_address",
  city: "destination_city",
  region: "destination_region",
  postal_code: "destination_postal_code",
  country: "destination_country",
};

const EMPTY: ShipmentInput = {
  service: "",
  origin_city: "",
  origin_region: "",
  origin_postal_code: "",
  origin_country: "",
  destination_city: "",
  destination_region: "",
  destination_postal_code: "",
  destination_country: "",
  sender_name: "",
  sender_email: "",
  sender_phone: "",
  pickup_address: "",
  recipient_name: "",
  recipient_email: "",
  recipient_phone: "",
  recipient_address: "",
  contents: "",
  pieces: 1,
  weight_kg: "",
  parcel_size: "",
  internal_notes: "",
};

const SIZE_LABELS: Record<string, string> = {
  envelope: "Envelope",
  small: "Small box",
  medium: "Medium box",
  large: "Large box",
  pallet: "Pallet",
};

function fromShipment(s: StaffShipment): ShipmentInput {
  const out = { ...EMPTY };
  for (const k of Object.keys(EMPTY) as (keyof ShipmentInput)[]) {
    const v = s[k as keyof StaffShipment];
    (out as Record<string, unknown>)[k] = v ?? "";
  }
  return out;
}

function toPayload(v: ShipmentInput): ShipmentInput {
  const trimmed = Object.fromEntries(
    Object.entries(v).map(([k, x]) => [
      k,
      typeof x === "string" ? x.trim() : x,
    ]),
  ) as ShipmentInput;
  return {
    ...trimmed,
    pieces: Number(v.pieces) || 1,
    weight_kg:
      v.weight_kg === "" || v.weight_kg === null ? null : Number(v.weight_kg),
  };
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="grid gap-6 border-t border-line pt-7 first:border-0 first:pt-0 @3xl:grid-cols-[14rem_1fr]">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <p className="font-display text-sm font-bold text-warm">{title}</p>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-steel-light">
            {description}
          </p>
        )}
      </div>
      <div className="grid gap-5 @lg:grid-cols-2">{children}</div>
    </fieldset>
  );
}

type Props =
  | {
      mode: "create";
      onSaved: (s: StaffShipment) => void;
      onCancel?: () => void;
    }
  | {
      mode: "edit";
      shipment: StaffShipment;
      onSaved: (s: StaffShipment) => void;
      onCancel?: () => void;
    };

export function ShipmentForm(props: Props) {
  const id = useId();
  const mutate = useStaffMutation();
  const [values, setValues] = useState<ShipmentInput>(
    props.mode === "edit" ? fromShipment(props.shipment) : EMPTY,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const f = (name: keyof ShipmentInput) => ({
    id: `${id}-${name}`,
    name,
    value: (values[name] ?? "") as string | number,
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => setValues((v) => ({ ...v, [name]: e.target.value })),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": describedBy(`${id}-${name}`, errors[name]?.[0]),
  });
  const err = (name: keyof ShipmentInput) => errors[name]?.[0];

  /** Apply a parsed address: only fields the parser found are overwritten. */
  function fill(k: PartyKeys, a: ParsedAddress) {
    const next: Partial<Record<keyof ShipmentInput, string>> = {};
    for (const key of [
      "name",
      "street",
      "city",
      "region",
      "postal_code",
      "country",
      "email",
      "phone",
    ] as const) {
      if (a[key]) next[k[key]] = a[key];
    }
    setValues((v) => ({ ...v, ...next }) as ShipmentInput);
    setErrors((e) =>
      Object.fromEntries(Object.entries(e).filter(([name]) => !(name in next))),
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFormError(null);
    const payload = toPayload(values);
    const res = await mutate(
      props.mode === "create"
        ? staffApi.createShipment(payload)
        : staffApi.updateShipment(props.shipment.id, payload),
    );
    setPending(false);
    if (res.ok) {
      setErrors({});
      props.onSaved(res.data);
      return;
    }
    if (res.result.kind === "validation") {
      setErrors(res.result.errors);
      setFormError(
        res.result.errors.non_field_errors?.[0] ??
          "Please fix the highlighted fields.",
      );
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
    } else {
      setFormError(res.message);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="@container space-y-7">
      {formError && <FormAlert>{formError}</FormAlert>}

      <Section title="Service">
        <Field
          id={`${id}-service`}
          label="Service"
          error={err("service")}
          className="@lg:col-span-2"
        >
          <NativeSelect {...f("service")} required>
            <option value="">Select service</option>
            {SERVICE_CODES.map((s) => (
              <option key={s} value={s}>
                AEVANTA {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </Section>

      {(
        [
          [
            "Sender",
            "sender",
            SENDER,
            "Ships from here. City and country become the origin shown on the public tracking page.",
          ],
          [
            "Recipient",
            "recipient",
            RECIPIENT,
            "Delivers here. City and country become the destination on the public tracking page; the rest stays private.",
          ],
        ] as const
      ).map(([title, who, k, description]) => (
        <Section key={who} title={title} description={description}>
          <AddressPaste who={who} onParsed={(a) => fill(k, a)} />
          <Field
            id={`${id}-${k.name}`}
            label="Full name or company"
            error={err(k.name)}
            className="@lg:col-span-2"
          >
            <Input {...f(k.name)} required autoComplete="off" />
          </Field>
          <Field
            id={`${id}-${k.street}`}
            label="Street address"
            optional
            error={err(k.street)}
            className="@lg:col-span-2"
          >
            <Textarea
              {...f(k.street)}
              rows={2}
              placeholder="House number, street, apartment / unit"
            />
          </Field>
          <Field id={`${id}-${k.city}`} label="City" error={err(k.city)}>
            <Input {...f(k.city)} required autoComplete="off" />
          </Field>
          <Field
            id={`${id}-${k.region}`}
            label="State / region"
            optional
            error={err(k.region)}
          >
            <Input {...f(k.region)} autoComplete="off" placeholder="e.g. FL" />
          </Field>
          <Field
            id={`${id}-${k.postal_code}`}
            label="ZIP / postal code"
            optional
            error={err(k.postal_code)}
          >
            <Input {...f(k.postal_code)} autoComplete="off" />
          </Field>
          <Field
            id={`${id}-${k.country}`}
            label="Country"
            error={err(k.country)}
          >
            <NativeSelect {...f(k.country)} required>
              <CountryOptions />
            </NativeSelect>
          </Field>
          <Field
            id={`${id}-${k.email}`}
            label="Email"
            optional
            error={err(k.email)}
            hint={
              who === "recipient"
                ? "Receives the label and tracking link."
                : undefined
            }
          >
            <Input {...f(k.email)} type="email" autoComplete="off" />
          </Field>
          <Field
            id={`${id}-${k.phone}`}
            label="Phone"
            optional
            error={err(k.phone)}
          >
            <Input {...f(k.phone)} type="tel" autoComplete="off" />
          </Field>
        </Section>
      ))}

      <Section title="Package">
        <Field
          id={`${id}-contents`}
          label="Contents"
          optional
          error={err("contents")}
          className="@lg:col-span-2"
          hint="e.g. Documents, electronics, clothing"
        >
          <Input {...f("contents")} autoComplete="off" />
        </Field>
        <Field id={`${id}-pieces`} label="Pieces" error={err("pieces")}>
          <Input
            {...f("pieces")}
            type="number"
            min={1}
            max={10000}
            inputMode="numeric"
          />
        </Field>
        <Field
          id={`${id}-weight_kg`}
          label="Total weight (kg)"
          optional
          error={err("weight_kg")}
        >
          <Input
            {...f("weight_kg")}
            type="number"
            min={0.01}
            step={0.01}
            inputMode="decimal"
          />
        </Field>
        <Field
          id={`${id}-parcel_size`}
          label="Parcel size"
          optional
          error={err("parcel_size")}
          className="@lg:col-span-2"
        >
          <NativeSelect {...f("parcel_size")}>
            <option value="">Not specified</option>
            {PARCEL_SIZES.map((s) => (
              <option key={s} value={s}>
                {SIZE_LABELS[s] ?? s}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </Section>

      <Section title="Internal notes" description="Visible to staff only.">
        <Field
          id={`${id}-internal_notes`}
          label="Notes"
          optional
          error={err("internal_notes")}
          className="@lg:col-span-2"
        >
          <Textarea {...f("internal_notes")} rows={3} />
        </Field>
      </Section>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-6">
        {props.onCancel && (
          <Button type="button" variant="ghost" onClick={props.onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Save aria-hidden />
          )}
          {props.mode === "create"
            ? pending
              ? "Creating…"
              : "Create shipment"
            : pending
              ? "Saving…"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
