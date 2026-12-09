"use client";

import { useId, useState } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api, describeFailure } from "@/lib/api/client";
import type { ParcelSize, RateRequestInput, RateRequestReceipt, ServiceCode } from "@/lib/api/types";
import { rateRequestSchema, type RateRequestValues } from "@/lib/validation";
import { CountryOptions, describedBy, Field, FormAlert, Honeypot, NativeSelect } from "./fields";

const SIZES: { value: ParcelSize; label: string; hint: string }[] = [
  { value: "envelope", label: "Envelope", hint: "Documents" },
  { value: "small", label: "Small box", hint: "Shoebox size" },
  { value: "medium", label: "Medium box", hint: "Moving-box size" },
  { value: "large", label: "Large box", hint: "Bulky items" },
  { value: "pallet", label: "Pallet", hint: "Freight" },
];

const NOTES_HINT = "Contents, dimensions, preferred pickup date, special handling…";

const SHIPMENT_FIELDS: FieldPath<RateRequestValues>[] = ["origin_country", "destination_country", "weight_kg", "parcel_size"];

type Props = {
  /** compact: homepage tab, two short steps. full: /shipping page, one page with optional detail. */
  variant?: "compact" | "full";
  defaultService?: ServiceCode;
};

function toPayload(v: RateRequestValues): RateRequestInput {
  const opt = (s?: string) => (s && s.trim() ? s.trim() : undefined);
  return {
    origin_country: v.origin_country,
    destination_country: v.destination_country,
    weight_kg: Number(v.weight_kg),
    parcel_size: v.parcel_size,
    name: v.name.trim(),
    email: v.email.trim(),
    phone: opt(v.phone),
    service: v.service ? (v.service as ServiceCode) : undefined,
    origin_city: opt(v.origin_city),
    destination_city: opt(v.destination_city),
    quantity: v.quantity === "" || v.quantity == null ? undefined : Number(v.quantity),
    notes: opt(v.notes),
    website: v.website ?? "",
  };
}

export function RateRequestForm({ variant = "full", defaultService }: Props) {
  const id = useId();
  const compact = variant === "compact";
  const [step, setStep] = useState<"shipment" | "contact">("shipment");
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<(RateRequestReceipt & { email: string }) | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    setError,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RateRequestValues>({
    resolver: zodResolver(rateRequestSchema),
    defaultValues: {
      origin_country: "",
      destination_country: "",
      parcel_size: undefined,
      service: defaultService ?? "",
      website: "",
    },
    mode: "onTouched",
  });

  const size = useWatch({ control, name: "parcel_size" });

  async function next() {
    if (await trigger(SHIPMENT_FIELDS)) setStep("contact");
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await api.requestRates(toPayload(values));
    if (result.ok) {
      setReceipt({ ...result.data, email: values.email });
      return;
    }
    if (result.kind === "validation") {
      let mapped = false;
      for (const [field, messages] of Object.entries(result.errors)) {
        if (field in values) {
          setError(field as FieldPath<RateRequestValues>, { message: messages[0] });
          mapped = true;
          if (compact && SHIPMENT_FIELDS.includes(field as FieldPath<RateRequestValues>)) setStep("shipment");
        }
      }
      if (mapped) return;
    }
    setFormError(describeFailure(result));
  });

  if (receipt) {
    return (
      <div role="status" className="flex flex-col items-start gap-4">
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <div>
          <p className="font-display text-xl font-bold text-warm">Request received</p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-steel-light">
            Our team will review your shipment and reply to <span className="text-warm">{receipt.email}</span> with a price and next steps.
            This is a request for a price — nothing has been booked yet.
          </p>
        </div>
        <p className="text-sm text-steel-light">
          Your request reference: <span className="font-mono text-warm">{receipt.reference}</span>
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            reset();
            setReceipt(null);
            setStep("shipment");
          }}
        >
          New request
        </Button>
      </div>
    );
  }

  const f = (name: string) => `${id}-${name}`;
  const showShipment = !compact || step === "shipment";
  const showContact = !compact || step === "contact";

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-6" aria-label="Request shipping rates">
      <Honeypot {...register("website")} />

      {showShipment && (
        <fieldset className="space-y-5">
          <legend className={cn(compact ? "sr-only" : "mb-5 font-display text-lg font-bold text-warm")}>Your shipment</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={f("from")} label="From" error={errors.origin_country?.message}>
              <NativeSelect
                id={f("from")}
                autoComplete="country"
                aria-invalid={Boolean(errors.origin_country)}
                aria-describedby={describedBy(f("from"), errors.origin_country?.message)}
                {...register("origin_country")}
              >
                <CountryOptions />
              </NativeSelect>
            </Field>
            <Field id={f("to")} label="To" error={errors.destination_country?.message}>
              <NativeSelect
                id={f("to")}
                aria-invalid={Boolean(errors.destination_country)}
                aria-describedby={describedBy(f("to"), errors.destination_country?.message)}
                {...register("destination_country")}
              >
                <CountryOptions />
              </NativeSelect>
            </Field>
            {!compact && (
              <>
                <Field id={f("from-city")} label="From city" optional error={errors.origin_city?.message}>
                  <Input id={f("from-city")} autoComplete="address-level2" {...register("origin_city")} />
                </Field>
                <Field id={f("to-city")} label="To city" optional error={errors.destination_city?.message}>
                  <Input id={f("to-city")} {...register("destination_city")} />
                </Field>
              </>
            )}
          </div>

          <div className={cn("grid gap-5", !compact && "sm:grid-cols-[minmax(0,12rem)_minmax(0,10rem)_1fr]")}>
            <Field id={f("weight")} label="Weight (kg)" error={errors.weight_kg?.message} hint={compact ? undefined : "Total, estimated"}>
              <Input
                id={f("weight")}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                placeholder="e.g. 2.5"
                aria-invalid={Boolean(errors.weight_kg)}
                aria-describedby={describedBy(f("weight"), errors.weight_kg?.message, compact ? undefined : "Total, estimated")}
                {...register("weight_kg")}
              />
            </Field>
            {!compact && (
              <>
                <Field id={f("qty")} label="Pieces" optional error={errors.quantity?.message}>
                  <Input id={f("qty")} type="number" inputMode="numeric" min={1} step={1} {...register("quantity")} />
                </Field>
                <Field id={f("service")} label="Service" optional>
                  <NativeSelect id={f("service")} {...register("service")}>
                    <option value="">Not sure — advise me</option>
                    <option value="express">AEVANTA Express</option>
                    <option value="international">AEVANTA International</option>
                    <option value="freight">AEVANTA Freight</option>
                    <option value="business">AEVANTA Business</option>
                  </NativeSelect>
                </Field>
              </>
            )}
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-mist">Parcel size</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {SIZES.map((s) => (
                <label
                  key={s.value}
                  className={cn(
                    "flex min-h-16 cursor-pointer flex-col justify-center rounded-sm border px-3.5 py-2.5 transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal",
                    size === s.value ? "border-signal bg-signal/10" : "border-line-strong bg-ink hover:border-line-bright",
                  )}
                >
                  <input type="radio" value={s.value} className="sr-only" {...register("parcel_size")} />
                  <span className="text-sm font-semibold text-warm">{s.label}</span>
                  <span className="text-xs text-steel-light">{s.hint}</span>
                </label>
              ))}
            </div>
            {errors.parcel_size && (
              <p role="alert" className="mt-2 text-xs font-medium text-error">
                {errors.parcel_size.message}
              </p>
            )}
            {size === "pallet" && (
              <p className="mt-3 text-xs text-steel-light">Pallet and bulk shipments are handled by our freight team — add cargo details in the notes.</p>
            )}
          </fieldset>
        </fieldset>
      )}

      {showContact && (
        <fieldset className="space-y-5">
          <legend className={cn(compact ? "mb-1 text-sm text-steel-light" : "mb-5 font-display text-lg font-bold text-warm")}>
            Where should we send your price?
          </legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={f("name")} label="Full name" error={errors.name?.message}>
              <Input
                id={f("name")}
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={describedBy(f("name"), errors.name?.message)}
                {...register("name")}
              />
            </Field>
            <Field id={f("email")} label="Email" error={errors.email?.message}>
              <Input
                id={f("email")}
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={describedBy(f("email"), errors.email?.message)}
                {...register("email")}
              />
            </Field>
            <Field id={f("phone")} label="Phone" optional error={errors.phone?.message} className={cn(compact && "sm:col-span-2")}>
              <Input id={f("phone")} type="tel" autoComplete="tel" aria-invalid={Boolean(errors.phone)} {...register("phone")} />
            </Field>
          </div>
          {!compact && (
            <Field id={f("notes")} label="Anything else we should know?" optional error={errors.notes?.message} hint={NOTES_HINT}>
              <Textarea id={f("notes")} rows={4} aria-describedby={describedBy(f("notes"), errors.notes?.message, NOTES_HINT)} {...register("notes")} />
            </Field>
          )}
        </fieldset>
      )}

      {formError && <FormAlert>{formError}</FormAlert>}

      <div className="flex flex-wrap items-center gap-3">
        {compact && step === "shipment" ? (
          <Button type="button" onClick={next} className="h-13 px-7">
            Request price <ArrowRight aria-hidden />
          </Button>
        ) : (
          <>
            {compact && (
              <Button type="button" variant="ghost" onClick={() => setStep("shipment")} className="h-13">
                <ArrowLeft aria-hidden /> Back
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting} className="h-13 px-7">
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
              {isSubmitting ? "Sending…" : "Send request"}
            </Button>
          </>
        )}
        <p className="text-xs text-steel-light">No account needed. Prices are confirmed by our team — no automatic booking.</p>
      </div>
    </form>
  );
}
