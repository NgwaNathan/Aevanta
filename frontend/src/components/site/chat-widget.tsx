"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowUp, Loader2, MessageSquare, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Monogram } from "@/components/brand/monogram";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, apiConfigured, describeFailure } from "@/lib/api/client";
import type { ChatMessage, ChatSession } from "@/lib/api/types";

/*
 * Website chat. The visitor starts a conversation with their name + email; the
 * browser keeps {id, token} in localStorage. Staff answer from /dashboard/messages
 * (and can also send the reply by email — its link reopens the chat here via ?chat=).
 * No websockets: the thread polls every few seconds while open, and the closed
 * bubble checks for replies every 30 s.
 */

const STORAGE_KEY = "aevanta-chat";
const POLL_OPEN_MS = 4_000;
const POLL_CLOSED_MS = 30_000;
const STATUS_MS = 60_000;

type Stored = { id: string; token: string; email: string; reference: string };

/* ---- localStorage-backed session (an external store, so SSR renders "no session") */

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function saveSession(s: Stored | null) {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode: the chat still works until the tab closes */
  }
  listeners.forEach((l) => l());
}
function useStoredSession(): Stored | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as Stored;
      return s.id && s.token ? s : null;
    } catch {
      return null;
    }
  }, [raw]);
}

const redeemedKeys = new Set<string>();

const toStored = (s: ChatSession): Stored => ({
  id: s.id,
  token: s.token,
  email: s.email,
  reference: s.reference,
});

const timeFmt = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
});
function stamp(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? timeFmt.format(d)
    : `${dayFmt.format(d)}, ${timeFmt.format(d)}`;
}

/* ---- Widget -------------------------------------------------------------- */

export function ChatWidget() {
  const session = useStoredSession();
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [unread, setUnread] = useState(0);
  const [seed, setSeed] = useState<ChatMessage[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const panelId = useId();
  const bubbleRef = useRef<HTMLButtonElement>(null);

  // "Continue the conversation" links in reply emails land on /?chat=<key>.
  // Each key is redeemed once per page load (Strict Mode runs effects twice, and
  // redeeming rotates the token), and the result is applied even if the first
  // effect run was cleaned up.
  useEffect(() => {
    const url = new URL(window.location.href);
    const key = url.searchParams.get("chat");
    if (!key || redeemedKeys.has(key)) return;
    redeemedKeys.add(key);
    url.searchParams.delete("chat");
    window.history.replaceState(window.history.state, "", url.toString());
    (async () => {
      const res = await api.resumeChat(key);
      if (res.ok) {
        saveSession(toStored(res.data));
        setSeed(res.data.messages);
        setOnline(res.data.online);
      } else {
        setNotice(
          res.kind === "not_found"
            ? "That chat link has expired. Send us a new message below and we'll pick it up."
            : describeFailure(res),
        );
      }
      setOpen(true);
    })();
  }, []);

  // Team presence for the header while there's no thread to report it.
  useEffect(() => {
    if (!open || session || !apiConfigured) return;
    let cancelled = false;
    const check = async () => {
      const res = await api.chatStatus();
      if (!cancelled && res.ok) setOnline(res.data.online);
    };
    check();
    const timer = setInterval(check, STATUS_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open, session]);

  // Closed bubble: look for replies without marking them read.
  useEffect(() => {
    if (open || !session) return;
    let cancelled = false;
    const peek = async () => {
      const res = await api.chatThread(session.id, session.token, {
        peek: true,
        after: Number.MAX_SAFE_INTEGER,
      });
      if (cancelled) return;
      if (res.ok) setUnread(res.data.unread ?? 0);
      else if (res.kind === "not_found") saveSession(null);
    };
    peek();
    const timer = setInterval(peek, POLL_CLOSED_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open, session]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        bubbleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const toggle = () => {
    setOpen((o) => !o);
    setUnread(0);
  };

  const onStarted = useCallback((s: ChatSession) => {
    setSeed(s.messages);
    setOnline(s.online);
    setNotice(null);
    saveSession(toStored(s));
  }, []);

  const onLost = useCallback(() => {
    setNotice(
      "This chat was opened in another browser. Start a new one below — your earlier messages are safe with our team.",
    );
    setSeed(null);
    saveSession(null);
  }, []);

  const startOver = () => {
    if (
      !window.confirm(
        "Start a new chat? You won't see this conversation here any more, but our team still has it.",
      )
    )
      return;
    setSeed(null);
    saveSession(null);
  };

  if (!apiConfigured) return null;

  return (
    <div className="print:hidden">
      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label="Chat with AEVANTA"
          className={cn(
            "fixed z-[70] flex flex-col overflow-hidden border-line-strong bg-ink shadow-[0_24px_64px_-12px_rgba(0,0,0,0.7)]",
            "inset-0 sm:inset-auto sm:right-6 sm:bottom-24 sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[380px] sm:rounded-sm sm:border",
            "motion-safe:animate-[aev-chat-in_180ms_var(--ease-brand,ease-out)]",
          )}
        >
          <header className="relative shrink-0 border-b-[3px] border-signal bg-obsidian px-5 pt-5 pb-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center bg-graphite">
                <Monogram className="w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-extrabold tracking-wide text-warm uppercase">
                  AEVANTA support
                </p>
                <p className="mt-1 flex items-center gap-2 text-xs text-steel-light">
                  <span
                    aria-hidden
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      online
                        ? "bg-success shadow-[0_0_0_3px_rgba(34,197,94,0.18)]"
                        : "bg-steel",
                    )}
                  />
                  {online === null
                    ? "Connecting…"
                    : online
                      ? "We're online — replies in a few minutes"
                      : "We're away — we'll reply by email"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setOpen(false);
                  bubbleRef.current?.focus();
                }}
                aria-label="Close chat"
                className="-mt-1 -mr-2 text-steel-light"
              >
                <X aria-hidden />
              </Button>
            </div>
            {session && (
              <div className="mt-3 flex items-center justify-between gap-3 text-[0.6875rem] tracking-[0.12em] text-steel uppercase">
                <span className="truncate">Chat {session.reference}</span>
                <button
                  type="button"
                  onClick={startOver}
                  className="inline-flex items-center gap-1.5 text-steel-light transition-colors hover:text-warm focus-visible:outline-2 focus-visible:outline-signal"
                >
                  <RotateCcw className="size-3" aria-hidden /> New chat
                </button>
              </div>
            )}
          </header>

          {session ? (
            <Thread
              key={session.id}
              session={session}
              seed={seed}
              online={online}
              onOnline={setOnline}
              onLost={onLost}
            />
          ) : (
            <StartForm onStarted={onStarted} notice={notice} />
          )}
        </section>
      )}

      <button
        ref={bubbleRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={
          open
            ? "Close chat"
            : unread
              ? `Chat with AEVANTA — ${unread} new ${unread === 1 ? "reply" : "replies"}`
              : "Chat with AEVANTA"
        }
        className={cn(
          "group fixed right-4 bottom-4 z-[70] flex size-14 items-center justify-center rounded-sm bg-signal text-obsidian shadow-[0_12px_32px_-8px_rgba(255,106,0,0.55)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-signal-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-warm active:translate-y-0 sm:right-6 sm:bottom-6",
          open && "max-sm:hidden",
        )}
      >
        {open ? (
          <X className="size-6" aria-hidden />
        ) : (
          <MessageSquare className="size-6" strokeWidth={2.25} aria-hidden />
        )}
        {!open && unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-obsidian bg-warm px-1 text-[0.6875rem] font-bold text-obsidian"
          >
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}

/* ---- Start form ---------------------------------------------------------- */

type StartErrors = Partial<
  Record<"name" | "email" | "tracking_reference" | "message", string>
>;

function StartForm({
  onStarted,
  notice,
}: {
  onStarted: (s: ChatSession) => void;
  notice: string | null;
}) {
  const id = useId();
  const [errors, setErrors] = useState<StartErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? "").trim();
    const input = {
      name: v("name"),
      email: v("email"),
      tracking_reference: v("tracking_reference"),
      message: v("message"),
      website: v("website"),
      page: window.location.pathname,
    };
    const next: StartErrors = {};
    if (input.name.length < 2) next.name = "Please tell us your name.";
    if (!/^\S+@\S+\.\S+$/.test(input.email))
      next.email = "We need a valid email so we can reply.";
    if (input.message.length < 2) next.message = "Type your question.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setBusy(true);
    const res = await api.startChat(input);
    setBusy(false);
    if (res.ok) return onStarted(res.data);
    if (res.kind === "validation") {
      const fieldErrors: StartErrors = {};
      for (const k of [
        "name",
        "email",
        "tracking_reference",
        "message",
      ] as const)
        if (res.errors[k]?.[0]) fieldErrors[k] = res.errors[k][0];
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length) return;
    }
    setFormError(describeFailure(res));
  };

  const field = (
    name: keyof StartErrors,
    label: string,
    input: React.ReactNode,
    hint?: string,
  ) => (
    <div>
      <label
        htmlFor={`${id}-${name}`}
        className="mb-1.5 flex items-baseline justify-between text-xs font-medium text-mist"
      >
        {label}
        {hint && <span className="font-normal text-steel">{hint}</span>}
      </label>
      {input}
      {errors[name] && (
        <p id={`${id}-${name}-error`} className="mt-1.5 text-xs text-error">
          {errors[name]}
        </p>
      )}
    </div>
  );
  const a11y = (name: keyof StartErrors) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5">
        {notice && (
          <p className="border-l-2 border-warning bg-warning/10 px-3 py-2.5 text-xs leading-relaxed text-mist">
            {notice}
          </p>
        )}
        <div>
          <p className="font-display text-xl leading-tight font-extrabold text-warm uppercase">
            How can we help?
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-steel-light">
            Ask about a shipment, a quote or anything else. If you leave,
            we&apos;ll send our reply to your email.
          </p>
        </div>
        {field(
          "name",
          "Your name",
          <Input
            {...a11y("name")}
            autoComplete="name"
            className="h-11"
            autoFocus
          />,
        )}
        {field(
          "email",
          "Email",
          <Input
            {...a11y("email")}
            type="email"
            autoComplete="email"
            className="h-11"
          />,
        )}
        {field(
          "tracking_reference",
          "Tracking number",
          <Input
            {...a11y("tracking_reference")}
            placeholder="AEV-XXXX-XXXX-XXXX"
            className="h-11 font-mono uppercase placeholder:normal-case"
            autoCapitalize="characters"
            spellCheck={false}
          />,
          "Optional",
        )}
        {field(
          "message",
          "Message",
          <Textarea
            {...a11y("message")}
            rows={3}
            maxLength={4000}
            className="min-h-24 resize-none"
          />,
        )}
        {/* Honeypot: hidden from people, tempting to bots. */}
        <div
          aria-hidden
          className="absolute -left-[9999px] h-px w-px overflow-hidden"
        >
          <label htmlFor={`${id}-website`}>Website</label>
          <input
            id={`${id}-website`}
            name="website"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
        {formError && (
          <p role="alert" className="text-sm text-error">
            {formError}
          </p>
        )}
      </div>
      <div className="shrink-0 border-t border-line bg-obsidian/60 px-5 py-4">
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Start chat
        </Button>
        <p className="mt-2.5 text-center text-[0.6875rem] text-steel">
          By chatting you agree to our{" "}
          <a
            href="/legal/privacy"
            className="underline underline-offset-2 hover:text-warm"
          >
            privacy policy
          </a>
          .
        </p>
      </div>
    </form>
  );
}

/* ---- Thread -------------------------------------------------------------- */

function Thread({
  session,
  seed,
  online,
  onOnline,
  onLost,
}: {
  session: Stored;
  seed: ChatMessage[] | null;
  online: boolean | null;
  onOnline: (online: boolean) => void;
  onLost: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(seed ?? []);
  const [loaded, setLoaded] = useState(Boolean(seed));
  const [closed, setClosed] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastId = useRef(seed?.at(-1)?.id ?? 0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const composerId = useId();

  const merge = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      return fresh.length ? [...prev, ...fresh] : prev;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      const res = await api.chatThread(session.id, session.token, {
        after: lastId.current,
      });
      if (cancelled) return;
      if (res.ok) {
        merge(res.data.messages);
        setLoaded(true);
        setClosed(res.data.status === "closed");
        onOnline(res.data.online);
      } else if (res.kind === "not_found") {
        onLost();
      }
    };
    poll();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") poll();
    }, POLL_OPEN_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [session, merge, onOnline, onLost]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const res = await api.sendChatMessage(session.id, session.token, body);
    setSending(false);
    if (res.ok) {
      merge([res.data]);
      setDraft("");
      setClosed(false);
      inputRef.current?.focus();
    } else if (res.kind === "not_found") {
      onLost();
    } else {
      setError(describeFailure(res));
    }
  };

  const hasReply = messages.some((m) => m.author === "staff");

  return (
    <>
      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5"
        aria-live="polite"
        aria-relevant="additions"
        aria-busy={!loaded}
      >
        {!loaded && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-steel-light">
            <Loader2 className="size-4 animate-spin text-signal" aria-hidden />{" "}
            Loading your chat…
          </p>
        )}
        {messages.map((m, i) => {
          const mine = m.author === "visitor";
          const firstOfRun = i === 0 || messages[i - 1].author !== m.author;
          return (
            <div
              key={m.id}
              className={cn(
                "flex flex-col",
                mine ? "items-end" : "items-start",
              )}
            >
              {!mine && firstOfRun && (
                <p className="mb-1.5 flex items-center gap-2 text-[0.6875rem] font-semibold tracking-[0.1em] text-steel-light uppercase">
                  <span
                    aria-hidden
                    className="flex size-5 items-center justify-center bg-graphite"
                  >
                    <Monogram className="w-3" />
                  </span>
                  {m.name}
                </p>
              )}
              <div
                className={cn(
                  "max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
                  mine
                    ? "rounded-sm rounded-br-none bg-signal text-obsidian"
                    : "rounded-sm rounded-tl-none border-l-2 border-signal bg-graphite text-warm",
                )}
              >
                <span className="sr-only">{mine ? "You" : m.name}: </span>
                {m.body}
              </div>
              <time
                dateTime={m.created_at}
                className="mt-1 text-[0.6875rem] text-steel"
              >
                {stamp(m.created_at)}
              </time>
            </div>
          );
        })}
        {loaded && !hasReply && (
          <p className="mx-auto max-w-[17rem] border border-dashed border-line-strong px-3 py-2.5 text-center text-xs leading-relaxed text-steel-light">
            {online
              ? "Thanks — someone from our team will be with you shortly."
              : `Thanks — our team is away right now. We'll reply here and by email to ${session.email}.`}
          </p>
        )}
        {closed && (
          <p className="text-center text-xs text-steel">
            This chat was marked as resolved. Send a message to reopen it.
          </p>
        )}
      </div>

      <form
        className="shrink-0 border-t border-line bg-obsidian/60 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {error && (
          <p role="alert" className="mb-2 px-1 text-xs text-error">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2 rounded-sm border border-line-strong bg-ink p-1.5 transition-colors focus-within:border-signal">
          <label htmlFor={composerId} className="sr-only">
            Message
          </label>
          <textarea
            ref={inputRef}
            id={composerId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder="Write a message…"
            className="field-sizing-content max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-base text-warm outline-none placeholder:text-steel md:text-sm"
          />
          <Button
            type="submit"
            size="icon-sm"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="size-9"
          >
            {sending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <ArrowUp aria-hidden />
            )}
          </Button>
        </div>
        <p className="mt-2 px-1 text-[0.6875rem] text-steel">
          Enter to send · Shift + Enter for a new line
        </p>
      </form>
    </>
  );
}
