"use client";

import { useId, useState } from "react";
import { Loader2, Lock, Save, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describedBy, Field, FormAlert } from "@/components/forms/fields";
import type { FieldErrors } from "@/lib/api/types";
import { staffApi } from "@/lib/staff/api";
import type { EmailSettings, EmailSettingsInput } from "@/lib/staff/types";
import { useAuth } from "./auth";
import { PageHeader } from "./shell";
import { useStaffMutation, useStaffQuery } from "./use-staff";

type Notice = { tone: "ok" | "error"; text: string } | null;

const FIELDS: (keyof EmailSettingsInput)[] = [
  "from_name",
  "from_email",
  "support_email",
  "notify_email",
  "shipment_emails_enabled",
];

function pick(s: EmailSettings): EmailSettingsInput {
  return Object.fromEntries(FIELDS.map((k) => [k, s[k]])) as EmailSettingsInput;
}

/** Dashboard → Settings: the addresses used on every outgoing email. */
export function EmailSettingsPage() {
  const { data, setData, error } = useStaffQuery(
    () => staffApi.emailSettings(),
    [],
  );

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Email"
        description="The addresses on every email the website sends: shipment labels, chat replies and team alerts."
      />
      {error && <FormAlert>{error}</FormAlert>}
      {!data && !error && (
        <p role="status" className="flex items-center text-sm text-steel-light">
          <Loader2
            className="mr-3 size-4 animate-spin text-signal"
            aria-hidden
          />
          Loading settings…
        </p>
      )}
      {data && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <SettingsForm settings={data} onSaved={setData} />
          <div className="space-y-6">
            <DeliveryPanel settings={data} />
            <TestEmailPanel />
          </div>
        </div>
      )}
    </>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-line bg-graphite" aria-label={title}>
      <header className="border-b border-line px-5 py-4">
        <h2 className="font-display text-sm font-bold tracking-wide text-warm uppercase">
          {title}
        </h2>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function SettingsForm({
  settings,
  onSaved,
}: {
  settings: EmailSettings;
  onSaved: (s: EmailSettings) => void;
}) {
  const id = useId();
  const mutate = useStaffMutation();
  const [values, setValues] = useState(() => pick(settings));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState(false);
  const locked = !settings.can_edit;
  const dirty = FIELDS.some((k) => values[k] !== settings[k]);

  const text = (
    name: Exclude<keyof EmailSettingsInput, "shipment_emails_enabled">,
    hint: string,
  ) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    disabled: locked,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": describedBy(`${id}-${name}`, errors[name]?.[0], hint),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setNotice(null);
    },
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setErrors({});
    setNotice(null);
    const res = await mutate(staffApi.updateEmailSettings(values));
    setPending(false);
    if (res.ok) {
      onSaved(res.data);
      setValues(pick(res.data));
      return setNotice({
        tone: "ok",
        text: "Email settings saved. New emails use them straight away.",
      });
    }
    if (res.result.kind === "validation") setErrors(res.result.errors);
    setNotice({ tone: "error", text: res.message });
  }

  const HINTS = {
    from_name: "Shown as the sender in the customer's inbox.",
    from_email:
      "Must be on a domain verified with your email service (e.g. Resend).",
    support_email:
      "Customer replies go here, and it's shown in emails as the contact address. Use an inbox someone reads.",
    notify_email:
      "Gets an alert for each new chat and enquiry. Leave blank for no alerts.",
  };

  return (
    <form onSubmit={save} noValidate className="border border-line bg-graphite">
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="font-display text-sm font-bold tracking-wide text-warm uppercase">
          Addresses
        </h2>
        {settings.updated_by && (
          <p className="text-xs text-steel">
            Last changed by {settings.updated_by} ·{" "}
            {new Date(settings.updated_at).toLocaleString()}
          </p>
        )}
      </header>
      <div className="space-y-6 p-5">
        {locked && (
          <p className="flex items-start gap-3 border-l-2 border-line-bright bg-ink px-4 py-3 text-sm text-steel-light">
            <Lock className="mt-0.5 size-4 shrink-0 text-steel" aria-hidden />
            Only an administrator can change these settings.
          </p>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          <Field
            id={`${id}-from_name`}
            label="Sender name"
            hint={HINTS.from_name}
            error={errors.from_name?.[0]}
          >
            <Input
              {...text("from_name", HINTS.from_name)}
              maxLength={100}
              autoComplete="off"
            />
          </Field>
          <Field
            id={`${id}-from_email`}
            label="Send from"
            hint={HINTS.from_email}
            error={errors.from_email?.[0]}
          >
            <Input
              {...text("from_email", HINTS.from_email)}
              type="email"
              placeholder="tracking@aevantalogistics.com"
              autoComplete="off"
            />
          </Field>
          <Field
            id={`${id}-support_email`}
            label="Replies go to"
            hint={HINTS.support_email}
            error={errors.support_email?.[0]}
          >
            <Input
              {...text("support_email", HINTS.support_email)}
              type="email"
              placeholder="support@aevantalogistics.com"
              autoComplete="off"
            />
          </Field>
          <Field
            id={`${id}-notify_email`}
            label="Team alerts to"
            optional
            hint={HINTS.notify_email}
            error={errors.notify_email?.[0]}
          >
            <Input
              {...text("notify_email", HINTS.notify_email)}
              type="email"
              placeholder="you@aevantalogistics.com"
              autoComplete="off"
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-3 border border-line bg-ink px-4 py-3 select-none has-disabled:cursor-not-allowed has-disabled:opacity-60">
          <input
            type="checkbox"
            checked={values.shipment_emails_enabled}
            disabled={locked}
            onChange={(e) => {
              setValues((v) => ({
                ...v,
                shipment_emails_enabled: e.target.checked,
              }));
              setNotice(null);
            }}
            className="mt-0.5 size-4 accent-[#ff6a00]"
          />
          <span>
            <span className="block text-sm font-medium text-mist">
              Email customers their label
            </span>
            <span className="block text-xs text-steel-light">
              When a shipment is created, the recipient and sender get the
              label, tracking number and tracking link.
            </span>
          </span>
        </label>

        {notice &&
          (notice.tone === "error" ? (
            <FormAlert>{notice.text}</FormAlert>
          ) : (
            <p
              role="status"
              className="border-l-2 border-success bg-success/10 px-4 py-3 text-sm text-warm"
            >
              {notice.text}
            </p>
          ))}

        {!locked && (
          <div className="flex justify-end gap-3">
            {dirty && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setValues(pick(settings));
                  setErrors({});
                  setNotice(null);
                }}
              >
                Discard changes
              </Button>
            )}
            <Button type="submit" size="sm" disabled={!dirty || pending}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Save aria-hidden />
              )}
              Save settings
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}

function DeliveryPanel({ settings }: { settings: EmailSettings }) {
  const connected = settings.delivery !== "console";
  return (
    <Panel title="Email service">
      <p className="flex items-center gap-2.5 text-sm font-medium text-warm">
        <span
          aria-hidden
          className={`size-2 rounded-full ${connected ? "bg-success" : "bg-warning"}`}
        />
        {connected ? "Connected" : "Not connected"}
      </p>
      <p className="mt-2 text-sm text-steel-light">
        {connected
          ? "Emails are delivered through your email service."
          : "Emails are printed to the server log instead of being sent."}
      </p>
      <p className="mt-3 text-xs text-steel">
        The service and its API key are set on the server (EMAIL_HOST and
        EMAIL_HOST_PASSWORD), not here, so the key never reaches the browser.
      </p>
    </Panel>
  );
}

function TestEmailPanel() {
  const id = useId();
  const { user } = useAuth();
  const mutate = useStaffMutation();
  // The shell renders pages only once signed in, so the user is known here.
  const [to, setTo] = useState(() => user?.email ?? "");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);


  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!to.trim())
      return setNotice({
        tone: "error",
        text: "Enter an address to send the test to.",
      });
    setPending(true);
    setNotice(null);
    const res = await mutate(staffApi.sendTestEmail(to.trim()));
    setPending(false);
    if (!res.ok) {
      const fieldError =
        res.result.kind === "validation"
          ? res.result.errors.to?.[0]
          : undefined;
      return setNotice({ tone: "error", text: fieldError ?? res.message });
    }
    setNotice(
      res.data.delivery === "console"
        ? {
            tone: "ok",
            text: "Email service isn't connected yet, so the test was printed to the server log.",
          }
        : {
            tone: "ok",
            text: `Test email sent to ${res.data.to}. Check the inbox (and spam folder).`,
          },
    );
  }

  return (
    <Panel title="Send a test">
      <form onSubmit={send} noValidate className="space-y-4">
        <Field id={`${id}-to`} label="Send to">
          <Input
            id={`${id}-to`}
            type="email"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setNotice(null);
            }}
            placeholder="you@example.com"
          />
        </Field>
        {notice &&
          (notice.tone === "error" ? (
            <FormAlert>{notice.text}</FormAlert>
          ) : (
            <p
              role="status"
              className="border-l-2 border-success bg-success/10 px-4 py-3 text-sm text-warm"
            >
              {notice.text}
            </p>
          ))}
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          className="w-full justify-center"
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Send aria-hidden />
          )}
          Send test email
        </Button>
        <p className="text-xs text-steel">
          Uses the saved settings. Save your changes first.
        </p>
      </form>
    </Panel>
  );
}
