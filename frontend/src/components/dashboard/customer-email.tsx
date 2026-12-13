"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, Loader2, Mail, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/forms/fields";
import { staffApi } from "@/lib/staff/api";
import type {
  EmailAudience,
  EmailPreview,
  StaffShipment,
} from "@/lib/staff/types";
import { useStaffMutation } from "./use-staff";

const WHO: Record<EmailAudience, string> = {
  recipient: "Recipient",
  sender: "Sender",
};

/** The label email customers receive: who gets it, a preview, and "send again". */
export function CustomerEmail({ shipment }: { shipment: StaffShipment }) {
  const mutate = useStaffMutation();
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [loading, setLoading] = useState<EmailAudience | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const addresses: [EmailAudience, string][] = [
    ["recipient", shipment.recipient_email],
    ["sender", shipment.sender_email],
  ];
  const any = addresses.some(([, email]) => email);

  async function open(audience: EmailAudience) {
    setLoading(audience);
    const res = await mutate(staffApi.emailPreview(shipment.id, audience));
    setLoading(null);
    if (res.ok) setPreview(res.data);
    else setNotice({ tone: "error", text: res.message });
  }

  async function send() {
    const to = addresses
      .filter(([, e]) => e)
      .map(([, e]) => e)
      .join(" and ");
    if (!window.confirm(`Send the label email to ${to}?`)) return;
    setSending(true);
    const res = await mutate(staffApi.sendEmail(shipment.id, "both"));
    setSending(false);
    if (!res.ok) return setNotice({ tone: "error", text: res.message });
    setNotice(
      res.data.delivery === "console"
        ? {
            tone: "ok",
            text: "Email service isn't connected yet, so the email was printed to the server log instead of sent.",
          }
        : { tone: "ok", text: `Sent to the ${res.data.sent.join(" and ")}.` },
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-steel-light">
        Customers receive this label, their tracking number and a tracking link
        when the shipment is created.
      </p>
      <ul className="divide-y divide-line border border-line">
        {addresses.map(([audience, email]) => (
          <li key={audience} className="flex items-center gap-3 px-4 py-3">
            <Mail className="size-4 shrink-0 text-steel" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-steel">{WHO[audience]}</p>
              <p className="truncate text-sm text-mist">
                {email || <span className="text-steel">No email on file</span>}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => open(audience)}
              disabled={loading !== null}
            >
              {loading === audience ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <Eye aria-hidden />
              )}
              Preview
            </Button>
          </li>
        ))}
      </ul>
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
      <div className="flex justify-end">
        <Button
          variant="secondary"
          size="sm"
          onClick={send}
          disabled={!any || sending}
          title={any ? undefined : "Add an email address to send"}
        >
          {sending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Send aria-hidden />
          )}
          Send email again
        </Button>
      </div>
      {preview && (
        <PreviewDialog preview={preview} onClose={() => setPreview(null)} />
      )}
    </div>
  );
}

function PreviewDialog({
  preview,
  onClose,
}: {
  preview: EmailPreview;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/70 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-preview-title"
    >
      <button
        aria-label="Close preview"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        tabIndex={-1}
      />
      <div className="relative flex w-full max-w-3xl flex-col border border-line-strong bg-ink">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0 text-sm">
            <p
              id="email-preview-title"
              className="font-display font-bold text-warm"
            >
              Email preview · {WHO[preview.audience]}
            </p>
            <p className="mt-1 truncate text-steel-light">
              <span className="text-steel">To:</span>{" "}
              {preview.to || "No email on file"}
            </p>
            {preview.subject && (
              <p className="truncate text-steel-light">
                <span className="text-steel">Subject:</span> {preview.subject}
              </p>
            )}
          </div>
          <Button
            ref={closeRef}
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close preview"
          >
            <X aria-hidden />
          </Button>
        </header>
        {preview.delivery === "console" && (
          <p className="border-b border-line bg-warning/10 px-5 py-2 text-xs text-warning">
            Email service not connected yet — emails are printed to the server
            log, not delivered.
          </p>
        )}
        <iframe
          title="Email preview"
          srcDoc={preview.html}
          sandbox="allow-popups"
          className="min-h-0 w-full flex-1 bg-obsidian"
        />
      </div>
    </div>
  );
}
