"use client";

import { useId, useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, describeFailure } from "@/lib/api/client";
import { CONTACT_TOPICS, type ContactReceipt, type ContactTopic } from "@/lib/api/types";
import { contactSchema, type ContactValues } from "@/lib/validation";
import { describedBy, Field, FormAlert, Honeypot, NativeSelect } from "./fields";

const TOPIC_LABELS: Record<ContactTopic, string> = {
  general: "General enquiry",
  tracking: "A shipment I'm tracking",
  shipping: "Sending a shipment",
  business: "Business or freight shipping",
  partnership: "Partnership enquiry",
  other: "Something else",
};

export function ContactForm({ defaultTopic }: { defaultTopic?: string }) {
  const id = useId();
  const f = (name: string) => `${id}-${name}`;
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ContactReceipt | null>(null);
  const topic = CONTACT_TOPICS.includes(defaultTopic as ContactTopic) ? (defaultTopic as ContactTopic) : "general";

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { topic, website: "" },
    mode: "onTouched",
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await api.sendContact({
      ...values,
      phone: values.phone || undefined,
      company: values.company || undefined,
      website: values.website ?? "",
    });
    if (result.ok) return setReceipt(result.data);
    if (result.kind === "validation") {
      const fields = Object.entries(result.errors).filter(([k]) => k in values);
      fields.forEach(([k, msgs]) => setError(k as FieldPath<ContactValues>, { message: msgs[0] }));
      if (fields.length) return;
    }
    setFormError(describeFailure(result));
  });

  if (receipt) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 border border-line bg-ink p-8">
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <p className="font-display text-xl font-bold text-warm">Message sent</p>
        <p className="text-sm leading-relaxed text-steel-light">
          Thank you — a member of the AEVANTA team will get back to you by email. Reference:{" "}
          <span className="font-mono text-warm">{receipt.reference}</span>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5" aria-label="Contact AEVANTA">
      <Honeypot {...register("website")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={f("name")} label="Full name" error={errors.name?.message}>
          <Input id={f("name")} autoComplete="name" aria-invalid={Boolean(errors.name)} aria-describedby={describedBy(f("name"), errors.name?.message)} {...register("name")} />
        </Field>
        <Field id={f("email")} label="Email" error={errors.email?.message}>
          <Input id={f("email")} type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={describedBy(f("email"), errors.email?.message)} {...register("email")} />
        </Field>
        <Field id={f("phone")} label="Phone" optional error={errors.phone?.message}>
          <Input id={f("phone")} type="tel" autoComplete="tel" aria-invalid={Boolean(errors.phone)} {...register("phone")} />
        </Field>
        <Field id={f("company")} label="Company" optional error={errors.company?.message}>
          <Input id={f("company")} autoComplete="organization" {...register("company")} />
        </Field>
      </div>
      <Field id={f("topic")} label="What can we help with?" error={errors.topic?.message}>
        <NativeSelect id={f("topic")} {...register("topic")}>
          {CONTACT_TOPICS.map((t) => (
            <option key={t} value={t}>
              {TOPIC_LABELS[t]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id={f("message")} label="Message" error={errors.message?.message}>
        <Textarea id={f("message")} rows={6} aria-invalid={Boolean(errors.message)} aria-describedby={describedBy(f("message"), errors.message?.message)} {...register("message")} />
      </Field>

      {formError && <FormAlert>{formError}</FormAlert>}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isSubmitting} className="h-13 px-8">
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {isSubmitting ? "Sending…" : "Send message"}
        </Button>
        <p className="text-xs text-steel-light">We use your details only to respond to this enquiry.</p>
      </div>
    </form>
  );
}
