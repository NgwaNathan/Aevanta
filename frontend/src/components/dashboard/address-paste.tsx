"use client";

import { useId, useState } from "react";
import { CheckCircle2, ClipboardPaste, Loader2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { staffApi } from "@/lib/staff/api";
import type { ParsedAddress } from "@/lib/staff/types";
import { useStaffMutation } from "./use-staff";

/**
 * Paste an address exactly as the customer sent it; the API splits it into
 * name / street / city / state / postcode / country (and email/phone if present).
 */
export function AddressPaste({
  who,
  onParsed,
}: {
  who: string;
  onParsed: (a: ParsedAddress) => void;
}) {
  const id = useId();
  const mutate = useStaffMutation();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  async function parse(value = text) {
    if (!value.trim()) return;
    setPending(true);
    setStatus(null);
    const res = await mutate(staffApi.parseAddress(value));
    setPending(false);
    if (!res.ok) return setStatus({ ok: false, text: res.message });
    onParsed(res.data);
    setStatus({
      ok: !res.data.notes.length,
      text: res.data.notes.length
        ? `Filled in. ${res.data.notes.join(" ")}`
        : "Filled in — check the fields below.",
    });
  }

  return (
    <div className="border border-dashed border-line-bright bg-obsidian/40 p-4 @lg:col-span-2">
      <label
        htmlFor={id}
        className="flex items-center gap-2 text-sm font-medium text-mist"
      >
        <ClipboardPaste className="size-4 text-signal" aria-hidden />
        Paste {who}&apos;s address
        <span className="font-normal text-steel">
          — as the customer sent it
        </span>
      </label>
      <Textarea
        id={id}
        value={text}
        rows={3}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          // Parse straight away when the box was empty; otherwise wait for the button.
          if (!text.trim() && pasted.trim())
            requestAnimationFrame(() => parse(pasted));
        }}
        placeholder={"e.g. Chad Jordan\n1012 12th Street\nLafayette OR 97127"}
        className="mt-2"
        aria-describedby={`${id}-status`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => parse()}
          disabled={pending || !text.trim()}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Wand2 aria-hidden />
          )}
          Fill in fields
        </Button>
        <p
          id={`${id}-status`}
          role="status"
          className={
            status?.ok
              ? "flex items-center gap-1.5 text-xs text-success"
              : "text-xs text-warning"
          }
        >
          {status?.ok && <CheckCircle2 className="size-3.5" aria-hidden />}
          {status?.text}
        </p>
      </div>
    </div>
  );
}
