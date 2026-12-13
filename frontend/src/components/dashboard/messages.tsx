"use client";

import { Suspense, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Loader2,
  Mail,
  MessagesSquare,
  Package,
  RotateCcw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Monogram } from "@/components/brand/monogram";
import { FormAlert } from "@/components/forms/fields";
import { staffApi } from "@/lib/staff/api";
import type {
  ChatStatus,
  Conversation,
  ConversationListItem,
  StaffChatMessage,
} from "@/lib/staff/types";
import { cn } from "@/lib/utils";
import { useChatUnread } from "./chat-unread";
import { PageHeader } from "./shell";
import { useStaffMutation, useStaffQuery } from "./use-staff";

const LIST_POLL_MS = 5_000;
const THREAD_POLL_MS = 4_000;

const FILTERS: { value: ChatStatus | "all"; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Resolved" },
  { value: "all", label: "All" },
];

const timeFmt = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});

function shortTime(iso: string) {
  const d = new Date(iso);
  return new Date().toDateString() === d.toDateString()
    ? timeFmt.format(d)
    : dayFmt.format(d);
}
function fullTime(iso: string) {
  const d = new Date(iso);
  return `${dayFmt.format(d)}, ${timeFmt.format(d)}`;
}
function ago(iso: string | null) {
  if (!iso) return "never";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return fullTime(iso);
}

export function Messages() {
  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Messages"
        description="Live chats from the website. Reply here — and tick “also email” when the visitor has left."
      />
      <Suspense fallback={null}>
        <Inbox />
      </Suspense>
    </>
  );
}

function Inbox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = params.get("c");
  const [filter, setFilter] = useState<ChatStatus | "all">("open");
  const [q, setQ] = useState("");

  const list = useStaffQuery(
    () => staffApi.chats({ status: filter, q }),
    [filter, q],
    {
      pollMs: LIST_POLL_MS,
    },
  );

  const select = (id: string | null) =>
    router.replace(id ? `${pathname}?c=${encodeURIComponent(id)}` : pathname, {
      scroll: false,
    });

  return (
    <div className="grid h-[calc(100dvh-15rem)] min-h-[32rem] overflow-hidden border border-line bg-ink lg:grid-cols-[22rem_1fr]">
      {/* Conversation list */}
      <aside
        className={cn(
          "flex min-h-0 flex-col border-line lg:border-r",
          selected && "max-lg:hidden",
        )}
        aria-label="Conversations"
      >
        <div className="shrink-0 space-y-3 border-b border-line p-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-steel"
              aria-hidden
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, email, CHT-… or AEV-…"
              aria-label="Search conversations"
              className="h-10 w-full rounded-sm border border-line-strong bg-obsidian pr-3 pl-9 text-sm text-warm outline-none placeholder:text-steel focus-visible:border-signal"
            />
          </div>
          <div role="tablist" aria-label="Status" className="flex gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                aria-selected={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "flex-1 rounded-sm px-3 py-1.5 text-xs font-semibold tracking-[0.08em] uppercase transition-colors",
                  filter === f.value
                    ? "bg-signal/15 text-signal"
                    : "text-steel-light hover:bg-white/5 hover:text-warm",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {list.error && !list.data && (
            <div className="p-3">
              <FormAlert>{list.error}</FormAlert>
            </div>
          )}
          {!list.data && !list.error && (
            <p className="flex items-center gap-2 p-5 text-sm text-steel-light">
              <Loader2
                className="size-4 animate-spin text-signal"
                aria-hidden
              />{" "}
              Loading…
            </p>
          )}
          {list.data && list.data.results.length === 0 && (
            <p className="p-6 text-center text-sm text-steel-light">
              {q
                ? "No conversations match your search."
                : filter === "open"
                  ? "No open chats. You're all caught up."
                  : "Nothing here yet."}
            </p>
          )}
          <ul>
            {list.data?.results.map((c) => (
              <ConversationRow
                key={c.id}
                c={c}
                active={c.id === selected}
                onSelect={() => select(c.id)}
              />
            ))}
          </ul>
        </div>
      </aside>

      {/* Thread */}
      <section
        className={cn("flex min-h-0 flex-col", !selected && "max-lg:hidden")}
        aria-label="Conversation"
      >
        {selected ? (
          <ThreadPane
            key={selected}
            id={selected}
            onBack={() => select(null)}
            onChanged={list.reload}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <MessagesSquare className="size-10 text-line-bright" aria-hidden />
            <p className="text-sm text-steel-light">
              Select a conversation to read and reply.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function ConversationRow({
  c,
  active,
  onSelect,
}: {
  c: ConversationListItem;
  active: boolean;
  onSelect: () => void;
}) {
  const unread = c.staff_unread > 0;
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? "true" : undefined}
        className={cn(
          "relative block w-full border-b border-line px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal",
          active ? "bg-signal/10" : "hover:bg-white/[0.03]",
        )}
      >
        {active && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 w-0.5 bg-signal"
          />
        )}
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-sm",
              unread ? "font-bold text-warm" : "font-medium text-mist",
            )}
          >
            {c.name}
          </span>
          <time
            dateTime={c.last_message_at}
            className="shrink-0 text-[0.6875rem] text-steel"
          >
            {shortTime(c.last_message_at)}
          </time>
        </span>
        <span className="mt-1 flex items-center gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-xs",
              unread ? "text-steel-light" : "text-steel",
            )}
          >
            {c.preview_author === "staff" && (
              <span className="text-steel">You: </span>
            )}
            {c.preview}
          </span>
          {unread && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-signal px-1.5 text-[0.6875rem] font-bold text-obsidian">
              {c.staff_unread}
              <span className="sr-only"> unread</span>
            </span>
          )}
        </span>
        <span className="mt-1.5 flex gap-2 font-mono text-[0.625rem] tracking-wide text-steel">
          {c.reference}
          {c.tracking_reference && (
            <span className="text-signal/80">{c.tracking_reference}</span>
          )}
          {c.status === "closed" && (
            <span className="ml-auto font-sans uppercase">Resolved</span>
          )}
        </span>
      </button>
    </li>
  );
}

function ThreadPane({
  id,
  onBack,
  onChanged,
}: {
  id: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const { data, setData, error } = useStaffQuery(
    () => staffApi.chat(id),
    [id],
    { pollMs: THREAD_POLL_MS },
  );
  const { refresh } = useChatUnread();
  const mutate = useStaffMutation();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const count = data?.messages.length ?? 0;

  // Opening a conversation marks it read on the server — refresh the badge and list.
  const opened = Boolean(data);
  useEffect(() => {
    if (!opened) return;
    refresh();
    onChanged();
  }, [opened, refresh, onChanged]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  if (error && !data) {
    return (
      <div className="p-6">
        <FormAlert>{error}</FormAlert>
      </div>
    );
  }
  if (!data) {
    return (
      <p className="flex flex-1 items-center justify-center gap-2 text-sm text-steel-light">
        <Loader2 className="size-4 animate-spin text-signal" aria-hidden />{" "}
        Loading conversation…
      </p>
    );
  }

  const setStatus = async (status: ChatStatus) => {
    setBusy(true);
    setActionError(null);
    const res = await mutate(staffApi.setChatStatus(id, status));
    setBusy(false);
    if (res.ok) {
      setData(res.data);
      onChanged();
    } else setActionError(res.message);
  };

  const appended = (m: StaffChatMessage) => {
    setData((d) =>
      d && !d.messages.some((x) => x.id === m.id)
        ? { ...d, status: "open", messages: [...d.messages, m] }
        : d,
    );
    onChanged();
  };

  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-4 py-3.5 sm:px-5">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onBack}
          aria-label="Back to conversations"
          className="lg:hidden"
        >
          <ArrowLeft aria-hidden />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2.5">
            <span className="truncate font-display text-lg font-extrabold text-warm uppercase">
              {data.name}
            </span>
            <Presence c={data} />
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-steel-light">
            <a
              href={`mailto:${data.email}?subject=${encodeURIComponent(`Re: your chat ${data.reference}`)}`}
              className="inline-flex items-center gap-1.5 hover:text-warm"
            >
              <Mail className="size-3.5 text-steel" aria-hidden /> {data.email}
            </a>
            <span className="font-mono text-steel">{data.reference}</span>
            {data.tracking_reference &&
              (data.shipment_id ? (
                <Link
                  href={`/dashboard/shipments/${data.shipment_id}`}
                  className="inline-flex items-center gap-1.5 font-mono text-signal hover:underline"
                >
                  <Package className="size-3.5" aria-hidden />{" "}
                  {data.tracking_reference}
                </Link>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 font-mono text-steel"
                  title="No shipment with this tracking number"
                >
                  <Package className="size-3.5" aria-hidden />{" "}
                  {data.tracking_reference} (not found)
                </span>
              ))}
          </p>
        </div>
        {data.status === "open" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setStatus("closed")}
            disabled={busy}
          >
            <Check aria-hidden /> Mark resolved
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setStatus("open")}
            disabled={busy}
          >
            <RotateCcw aria-hidden /> Reopen
          </Button>
        )}
      </header>
      {actionError && (
        <div className="px-5 pt-3">
          <FormAlert>{actionError}</FormAlert>
        </div>
      )}

      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
        aria-live="polite"
        aria-relevant="additions"
      >
        {data.page_url && (
          <p className="text-center text-[0.6875rem] text-steel">
            Started {fullTime(data.created_at)} on{" "}
            <span className="font-mono">{data.page_url}</span>
          </p>
        )}
        {data.messages.map((m, i) => {
          const staff = m.author === "staff";
          const firstOfRun =
            i === 0 || data.messages[i - 1].author !== m.author;
          return (
            <div
              key={m.id}
              className={cn(
                "flex flex-col",
                staff ? "items-end" : "items-start",
              )}
            >
              {firstOfRun && (
                <p className="mb-1.5 flex items-center gap-2 text-[0.6875rem] font-semibold tracking-[0.1em] text-steel-light uppercase">
                  {staff && (
                    <span
                      aria-hidden
                      className="flex size-5 items-center justify-center bg-graphite"
                    >
                      <Monogram className="w-3" />
                    </span>
                  )}
                  {m.name}
                </p>
              )}
              <div
                className={cn(
                  "max-w-[min(85%,36rem)] rounded-sm px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
                  staff
                    ? "rounded-tr-none bg-signal/15 text-warm"
                    : "rounded-tl-none bg-graphite text-warm",
                )}
              >
                {m.body}
              </div>
              <p className="mt-1 flex items-center gap-2 text-[0.6875rem] text-steel">
                <time dateTime={m.created_at}>{fullTime(m.created_at)}</time>
                {m.emailed && (
                  <span className="inline-flex items-center gap-1 text-steel-light">
                    <Mail className="size-3" aria-hidden /> Emailed
                  </span>
                )}
              </p>
            </div>
          );
        })}
      </div>

      <Composer key={data.id} conversation={data} onSent={appended} />
    </>
  );
}

function Presence({ c }: { c: Conversation }) {
  return c.visitor_online ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.6875rem] font-semibold text-success">
      <span
        aria-hidden
        className="size-2 rounded-full bg-success shadow-[0_0_0_3px_rgba(34,197,94,0.18)]"
      />{" "}
      On the chat now
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.6875rem] text-steel">
      <span aria-hidden className="size-2 rounded-full bg-steel" /> Left · seen{" "}
      {ago(c.visitor_last_seen_at)}
    </span>
  );
}

function Composer({
  conversation,
  onSent,
}: {
  conversation: Conversation;
  onSent: (m: StaffChatMessage) => void;
}) {
  const mutate = useStaffMutation();
  const id = useId();
  const [body, setBody] = useState("");
  // null = follow presence: email by default when the visitor isn't on the chat.
  const [emailChoice, setEmailChoice] = useState<boolean | null>(null);
  const sendEmail = emailChoice ?? !conversation.visitor_online;
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const send = async () => {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    setNote(null);
    const res = await mutate(
      staffApi.replyToChat(conversation.id, text, sendEmail),
    );
    setSending(false);
    if (!res.ok) return setError(res.message);
    onSent(res.data.message);
    setBody("");
    setEmailChoice(null);
    if (sendEmail) {
      setNote(
        !res.data.emailed
          ? "Reply saved, but the email couldn't be sent. Check the email settings."
          : res.data.email_delivery === "console"
            ? "Reply saved. No email service is configured yet, so the email was printed to the server log."
            : `Reply sent and emailed to ${conversation.email}.`,
      );
    }
  };

  return (
    <form
      className="shrink-0 border-t border-line bg-obsidian/50 p-3 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {error && (
        <div className="mb-3">
          <FormAlert>{error}</FormAlert>
        </div>
      )}
      {note && (
        <p role="status" className="mb-3 text-xs text-steel-light">
          {note}
        </p>
      )}
      <div className="rounded-sm border border-line-strong bg-ink transition-colors focus-within:border-signal">
        <label htmlFor={`${id}-body`} className="sr-only">
          Reply to {conversation.name}
        </label>
        <textarea
          id={`${id}-body`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
          rows={3}
          maxLength={4000}
          placeholder={`Reply to ${conversation.name}…`}
          className="block max-h-48 min-h-20 w-full resize-none bg-transparent px-3.5 py-3 text-sm text-warm outline-none field-sizing-content placeholder:text-steel"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3 py-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-steel-light select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setEmailChoice(e.target.checked)}
              className="size-4 accent-[#ff6a00]"
            />
            <span>
              Also email this reply to{" "}
              <span className="text-warm">{conversation.email}</span>
            </span>
          </label>
          <span className="flex items-center gap-3">
            <span className="hidden text-[0.6875rem] text-steel sm:inline">
              ⌘/Ctrl + Enter
            </span>
            <Button type="submit" size="sm" disabled={!body.trim() || sending}>
              {sending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <ArrowUp aria-hidden />
              )}
              {sendEmail ? "Send & email" : "Send"}
            </Button>
          </span>
        </div>
      </div>
    </form>
  );
}
