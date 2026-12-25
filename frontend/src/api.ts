import { notifyItemsChanged, notifySpacesChanged } from "@/lib/itemsEvents";
import type {
  ConnectionRequest,
  Item,
  ItemKind,
  McpConnection,
  McpScope,
  Recurrence,
  Settings,
  Space,
} from "@/types";

export type ItemPatch = Partial<{
  title: string;
  body: string | null;
  link: string | null;
  kind: ItemKind;
  spaceId: string | null;
  done: boolean;
  priority: boolean;
  position: number;
  dueDate: string | null;
  dueTime: string | null;
  recurrence: Recurrence | null;
}>;

export type SettingsPatch = Partial<
  Pick<Settings, "reviewDay" | "reviewTime" | "timezone">
>;

let csrfToken: string | null = null;

async function fetchCsrfToken(): Promise<string> {
  const res = await fetch("/auth/csrf-token", { credentials: "include" });
  if (!res.ok) {
    throw new Error(`CSRF-Token konnte nicht geladen werden (${res.status})`);
  }

  const body: unknown = await res.json();
  if (
    typeof body !== "object" ||
    body === null ||
    !("csrfToken" in body) ||
    typeof body.csrfToken !== "string"
  ) {
    throw new Error("Ungültige CSRF-Token-Antwort");
  }

  csrfToken = body.csrfToken;
  return csrfToken;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** The consent page for AI assistants must open again after the login. */
export function loginUrl(): string {
  const { pathname, search } = window.location;
  return pathname === "/connect"
    ? `/auth/login?returnTo=${encodeURIComponent(pathname + search)}`
    : "/auth/login";
}

async function request<T>(
  path: string,
  options?: RequestInit,
  isRetry = false,
): Promise<T> {
  const method = (options?.method || "GET").toUpperCase();
  const needsCsrf = MUTATING_METHODS.has(method);

  if (needsCsrf && !csrfToken) {
    await fetchCsrfToken().catch(() => {
      /* if this fails, the request below will fail too and surface the real error */
    });
  }

  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(needsCsrf && csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
    },
    ...options,
  });

  if (res.status === 401) {
    window.location.href = loginUrl();
    throw new Error("unauthenticated");
  }

  if (res.status === 403 && needsCsrf && !isRetry) {
    // CSRF token likely stale (e.g. session renewed) - fetch a fresh one and retry once.
    csrfToken = null;
    await fetchCsrfToken().catch(() => {});
    return request<T>(path, options, true);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Anfrage fehlgeschlagen (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Run a mutation and broadcast an event afterwards so other views refresh. */
async function notifying<T>(promise: Promise<T>, notify: () => void) {
  const result = await promise;
  notify();
  return result;
}

export const api = {
  me: () =>
    request<{ id: string; email: string | null; name: string | null }>(
      "/auth/me",
    ),
  logout: () => request("/auth/logout", { method: "POST" }),

  spaces: {
    list: () => request<Space[]>("/api/spaces"),
    create: (data: { name: string; color?: string; icon?: string }) =>
      notifying(
        request<Space>("/api/spaces", {
          method: "POST",
          body: JSON.stringify(data),
        }),
        notifySpacesChanged,
      ),
    update: (
      id: string,
      data: Partial<{
        name: string;
        color: string;
        icon: string;
        position: number;
      }>,
    ) =>
      notifying(
        request<Space>(`/api/spaces/${id}`, {
          method: "PATCH",
          body: JSON.stringify(data),
        }),
        notifySpacesChanged,
      ),
    remove: (id: string) =>
      // Deleting a space also deletes its items.
      notifying(
        request<void>(`/api/spaces/${id}`, { method: "DELETE" }),
        () => {
          notifySpacesChanged();
          notifyItemsChanged();
        },
      ),
  },

  items: {
    list: (params?: { kind?: ItemKind; spaceId?: string }) => {
      const qs = new URLSearchParams();
      if (params?.kind) qs.set("kind", params.kind);
      if (params?.spaceId) qs.set("spaceId", params.spaceId);
      const query = qs.toString();
      return request<Item[]>(`/api/items${query ? `?${query}` : ""}`);
    },
    priority: () => request<Item[]>("/api/items/priority"),
    /** Open tasks due on/before `date` (local "YYYY-MM-DD") or starred. */
    today: (date: string) =>
      request<Item[]>(`/api/items/today?date=${encodeURIComponent(date)}`),
    create: (data: {
      title: string;
      body?: string | null;
      link?: string | null;
      kind?: ItemKind;
      spaceId?: string | null;
      dueDate?: string | null;
      dueTime?: string | null;
    }) =>
      notifying(
        request<Item>("/api/items", {
          method: "POST",
          body: JSON.stringify(data),
        }),
        notifyItemsChanged,
      ),
    /** Items in all spaces and the inbox with `text` in title or body. */
    search: (text: string) =>
      request<{ items: Item[]; hasMore: boolean }>(
        `/api/items/search?q=${encodeURIComponent(text)}`,
      ),
    update: (id: string, data: ItemPatch) =>
      notifying(
        request<Item>(`/api/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify(data),
        }),
        notifyItemsChanged,
      ),
    remove: (id: string) =>
      notifying(
        request<void>(`/api/items/${id}`, { method: "DELETE" }),
        notifyItemsChanged,
      ),
  },

  push: {
    config: () =>
      request<{ enabled: boolean; publicKey: string | null }>(
        "/api/push/config",
      ),
    subscribe: (subscription: PushSubscriptionJSON) =>
      request<{ ok: true }>("/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify(subscription),
      }),
    unsubscribe: (endpoint: string) =>
      request<void>("/api/push/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ endpoint }),
      }),
    test: () =>
      request<{ delivered: number }>("/api/push/test", { method: "POST" }),
  },

  connections: {
    list: () => request<McpConnection[]>("/api/connections"),
    remove: (id: string) =>
      request<void>(`/api/connections/${id}`, { method: "DELETE" }),
    request: (token: string) =>
      request<ConnectionRequest>(
        `/api/connections/request?request=${encodeURIComponent(token)}`,
      ),
    decide: (data: { request: string; allow: boolean; scope: McpScope }) =>
      request<{ redirectTo: string }>("/api/connections/decision", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  },

  settings: {
    get: () => request<Settings>("/api/settings"),
    update: (data: SettingsPatch) =>
      request<Settings>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    completeReview: () =>
      request<Settings>("/api/settings/review-complete", { method: "POST" }),
  },
};
