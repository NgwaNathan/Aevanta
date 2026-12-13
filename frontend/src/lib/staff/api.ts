import type { ApiResult } from "@/lib/api/client";
import type { FieldErrors } from "@/lib/api/types";
import type {
  ChatStatus,
  ChatSummary,
  Conversation,
  ConversationListItem,
  CreatedShipment,
  EmailAudience,
  EmailDelivery,
  EmailPreview,
  EmailSettings,
  EmailSettingsInput,
  EventInput,
  ParsedAddress,
  Paginated,
  RateRequestState,
  ShipmentInput,
  ShipmentListItem,
  StaffChatMessage,
  StaffContactMessage,
  StaffRateRequest,
  StaffShipment,
  StaffUser,
  Stats,
} from "./types";

/**
 * Client for the staff API used by /dashboard. Authenticates with the Django
 * session cookie (credentials: "include"); unsafe requests carry the CSRF token
 * returned by the API, held in memory. Like the public client, every call
 * resolves to a typed result and never throws.
 *
 * Base URL: NEXT_PUBLIC_STAFF_API_BASE_URL, or the public base with /public → /staff.
 */

const PUBLIC_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
export const STAFF_BASE =
  // `||`, not `??`: Docker Compose passes an unset build arg as "" — treat that as unset.
  process.env.NEXT_PUBLIC_STAFF_API_BASE_URL?.replace(/\/+$/, "") ||
  PUBLIC_BASE?.replace(/\/public$/, "/staff");

const TIMEOUT_MS = 15_000;
let csrfToken: string | null = null;

export type StaffResult<T> = ApiResult<T> | { ok: false; kind: "unauthorized" };

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<StaffResult<T>> {
  if (!STAFF_BASE) return { ok: false, kind: "not_configured" };
  const method = (init.method ?? "GET").toUpperCase();
  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(method);
  if (unsafe && !csrfToken) await refreshCsrf();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${STAFF_BASE}${path}`, {
      ...init,
      method,
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(unsafe && csrfToken ? { "X-CSRFToken": csrfToken } : {}),
        ...init.headers,
      },
    });
  } catch {
    return { ok: false, kind: "network" };
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return { ok: true, data: undefined as T };
  if (res.ok) {
    try {
      return { ok: true, data: (await res.json()) as T };
    } catch {
      return { ok: false, kind: "server", status: res.status };
    }
  }
  if (res.status === 401 || res.status === 403) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    if (body.detail?.startsWith("CSRF")) {
      csrfToken = null; // stale token — next unsafe call fetches a fresh one
      return {
        ok: false,
        kind: "validation",
        errors: {
          non_field_errors: ["Your session token expired. Please try again."],
        },
      };
    }
    return { ok: false, kind: "unauthorized" };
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
    const { detail, ...fields } = (await res
      .json()
      .catch(() => ({}))) as Record<string, unknown>;
    const errors = fields as FieldErrors;
    if (typeof detail === "string") errors.non_field_errors = [detail];
    return { ok: false, kind: "validation", errors };
  }
  return { ok: false, kind: "server", status: res.status };
}

async function refreshCsrf() {
  const res = await request<{ csrfToken: string }>("/auth/csrf/");
  if (res.ok) csrfToken = res.data.csrfToken;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

function query(params: Record<string, string | number | undefined | null>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const staffApi = {
  async login(username: string, password: string) {
    await refreshCsrf();
    const res = await request<{ user: StaffUser; csrfToken: string }>(
      "/auth/login/",
      json("POST", { username, password }),
    );
    if (res.ok) csrfToken = res.data.csrfToken; // Django rotates the token on login
    return res;
  },
  async me() {
    const res = await request<{ user: StaffUser; csrfToken: string }>(
      "/auth/me/",
    );
    if (res.ok) csrfToken = res.data.csrfToken;
    return res;
  },
  async logout() {
    const res = await request<void>("/auth/logout/", { method: "POST" });
    csrfToken = null;
    return res;
  },

  stats: (days: number) => request<Stats>(`/stats/${query({ days })}`),

  shipments: (p: {
    q?: string;
    status?: string;
    service?: string;
    page?: number;
  }) => request<Paginated<ShipmentListItem>>(`/shipments/${query(p)}`),
  shipment: (id: string) =>
    request<StaffShipment>(`/shipments/${encodeURIComponent(id)}/`),
  createShipment: (input: ShipmentInput) =>
    request<CreatedShipment>("/shipments/", json("POST", input)),
  updateShipment: (id: string, input: Partial<ShipmentInput>) =>
    request<StaffShipment>(
      `/shipments/${encodeURIComponent(id)}/`,
      json("PATCH", input),
    ),
  deleteShipment: (id: string) =>
    request<void>(`/shipments/${encodeURIComponent(id)}/`, {
      method: "DELETE",
    }),
  addEvent: (id: string, input: EventInput) =>
    request<StaffShipment>(
      `/shipments/${encodeURIComponent(id)}/events/`,
      json("POST", input),
    ),
  deleteEvent: (id: string, eventId: number) =>
    request<StaffShipment>(
      `/shipments/${encodeURIComponent(id)}/events/${eventId}/`,
      { method: "DELETE" },
    ),
  emailPreview: (id: string, audience: EmailAudience) =>
    request<EmailPreview>(
      `/shipments/${encodeURIComponent(id)}/email/${query({ audience })}`,
    ),
  sendEmail: (id: string, audience: EmailAudience | "both") =>
    request<{ sent: EmailAudience[]; delivery: EmailDelivery }>(
      `/shipments/${encodeURIComponent(id)}/email/`,
      json("POST", { audience }),
    ),
  barcodeUrl: (id: string) =>
    `${STAFF_BASE}/shipments/${encodeURIComponent(id)}/barcode.svg`,

  chatSummary: () => request<ChatSummary>("/chats/summary/"),
  chats: (p: { status?: ChatStatus | "all"; q?: string }) =>
    request<{ results: ConversationListItem[]; unread: number }>(
      `/chats/${query(p)}`,
    ),
  chat: (id: string) =>
    request<Conversation>(`/chats/${encodeURIComponent(id)}/`),
  setChatStatus: (id: string, status: ChatStatus) =>
    request<Conversation>(
      `/chats/${encodeURIComponent(id)}/`,
      json("PATCH", { status }),
    ),
  replyToChat: (id: string, body: string, sendEmail: boolean) =>
    request<{
      message: StaffChatMessage;
      emailed: boolean;
      email_delivery: EmailDelivery;
    }>(
      `/chats/${encodeURIComponent(id)}/messages/`,
      json("POST", { body, send_email: sendEmail }),
    ),

  emailSettings: () => request<EmailSettings>("/settings/email/"),
  updateEmailSettings: (input: Partial<EmailSettingsInput>) =>
    request<EmailSettings>("/settings/email/", json("PATCH", input)),
  sendTestEmail: (to: string) =>
    request<{ to: string; delivery: EmailDelivery }>(
      "/settings/email/test/",
      json("POST", { to }),
    ),

  parseAddress: (text: string) =>
    request<ParsedAddress>("/parse-address/", json("POST", { text })),
  reverseGeocode: (lat: number, lng: number) =>
    request<{ city: string; country: string; address: string }>(
      `/geocode/reverse/${query({ lat: lat.toFixed(6), lng: lng.toFixed(6) })}`,
    ),

  rateRequests: (p: { state?: string; page?: number }) =>
    request<Paginated<StaffRateRequest>>(`/rate-requests/${query(p)}`),
  setRateRequestState: (id: number, state: RateRequestState) =>
    request<StaffRateRequest>(
      `/rate-requests/${id}/`,
      json("PATCH", { state }),
    ),
  contactMessages: (p: { handled?: string; page?: number }) =>
    request<Paginated<StaffContactMessage>>(`/contact-messages/${query(p)}`),
  setMessageHandled: (id: number, handled: boolean) =>
    request<StaffContactMessage>(
      `/contact-messages/${id}/`,
      json("PATCH", { handled }),
    ),
};

/** Human copy for failed staff results. */
export function describeStaffFailure(
  result: Exclude<StaffResult<unknown>, { ok: true }>,
): string {
  switch (result.kind) {
    case "unauthorized":
      return "Your session has ended. Please sign in again.";
    case "not_found":
      return "That record no longer exists.";
    case "validation":
      return (
        result.errors.non_field_errors?.[0] ??
        "Please check the highlighted fields and try again."
      );
    case "rate_limited":
      return "Too many attempts. Please wait a moment and try again.";
    case "network":
      return "We couldn't reach the AEVANTA API. Check that the backend is running.";
    case "not_configured":
      return "The API URL is not configured (NEXT_PUBLIC_API_BASE_URL).";
    default:
      return "Something went wrong on our side. Please try again.";
  }
}
