import type {
  ChatMessage,
  ChatSession,
  ChatStartInput,
  ChatThread,
  ContactInput,
  ContactReceipt,
  CoverageEntry,
  FieldErrors,
  PublicShipment,
  RateRequestInput,
  RateRequestReceipt,
} from "./types";

/**
 * Centralised client for the AEVANTA public API.
 * Base URL comes from NEXT_PUBLIC_API_BASE_URL (e.g. http://localhost:8000/api/public).
 * Every call resolves to a typed result — it never throws.
 */

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" }
  | { ok: false; kind: "validation"; errors: FieldErrors }
  | { ok: false; kind: "rate_limited"; retryAfter: number | null }
  | { ok: false; kind: "network" }
  | { ok: false; kind: "server"; status: number }
  | { ok: false; kind: "not_configured" };

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
const TIMEOUT_MS = 12_000;

export const apiConfigured = Boolean(BASE_URL);

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  if (!BASE_URL) return { ok: false, kind: "not_configured" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      signal: controller.signal,
      cache: "no-store",
    });
  } catch {
    return { ok: false, kind: "network" };
  } finally {
    clearTimeout(timer);
  }

  if (res.ok) {
    try {
      return { ok: true, data: (await res.json()) as T };
    } catch {
      return { ok: false, kind: "server", status: res.status };
    }
  }
  if (res.status === 404) return { ok: false, kind: "not_found" };
  if (res.status === 429) {
    const retry = Number(res.headers.get("Retry-After"));
    return {
      ok: false,
      kind: "rate_limited",
      retryAfter: Number.isFinite(retry) && retry > 0 ? retry : null,
    };
  }
  if (res.status === 400) {
    const errors = (await res.json().catch(() => ({}))) as FieldErrors;
    return { ok: false, kind: "validation", errors };
  }
  return { ok: false, kind: "server", status: res.status };
}

export const api = {
  trackShipment: (reference: string) =>
    request<PublicShipment>(`/tracking/${encodeURIComponent(reference)}/`),

  requestRates: (input: RateRequestInput) =>
    request<RateRequestReceipt>("/rate-requests/", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  sendContact: (input: ContactInput) =>
    request<ContactReceipt>("/contact/", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  coverage: () => request<CoverageEntry[]>("/coverage/"),

  /* Website chat — the token proves the browser owns the conversation. */
  chatStatus: () => request<{ online: boolean }>("/chat/status/"),
  startChat: (input: ChatStartInput) =>
    request<ChatSession>("/chat/", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  resumeChat: (key: string) =>
    request<ChatSession>("/chat/resume/", {
      method: "POST",
      body: JSON.stringify({ key }),
    }),
  chatThread: (
    id: string,
    token: string,
    opts: { after?: number; peek?: boolean } = {},
  ) => {
    const qs = new URLSearchParams();
    if (opts.after) qs.set("after", String(opts.after));
    if (opts.peek) qs.set("peek", "1");
    const q = qs.toString();
    return request<ChatThread>(
      `/chat/${encodeURIComponent(id)}/${q ? `?${q}` : ""}`,
      {
        headers: { "X-Chat-Token": token },
      },
    );
  },
  sendChatMessage: (id: string, token: string, body: string) =>
    request<ChatMessage>(`/chat/${encodeURIComponent(id)}/messages/`, {
      method: "POST",
      body: JSON.stringify({ body }),
      headers: { "X-Chat-Token": token },
    }),
};

/** Human copy for failed results — shared by every form. */
export function describeFailure(
  result: Exclude<ApiResult<unknown>, { ok: true }>,
): string {
  switch (result.kind) {
    case "not_found":
      return "We couldn't find what you were looking for.";
    case "validation":
      return (
        result.errors.non_field_errors?.[0] ??
        "Please check the highlighted fields and try again."
      );
    case "rate_limited":
      return "Too many requests in a short time. Please wait a moment and try again.";
    case "network":
      return "We couldn't reach the AEVANTA service. Check your connection and try again.";
    case "server":
      return "Something went wrong on our side. Please try again shortly.";
    case "not_configured":
      return "This service is not connected yet. Please contact AEVANTA directly.";
  }
}
