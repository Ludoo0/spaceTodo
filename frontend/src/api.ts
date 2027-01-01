import { getLanguage, getT } from "@/i18n";
import { browserTimeZone } from "@/lib/dates";
import { notifyItemsChanged, notifySpacesChanged } from "@/lib/itemsEvents";
import { deleteLater, flushDeletes, isDeleted } from "@/lib/undoDelete";
import type {
  ConnectionRequest,
  Item,
  ItemKind,
  McpAccess,
  McpConnection,
  McpScope,
  Recurrence,
  Settings,
  Space,
  User,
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
  Pick<Settings, "reviewDay" | "reviewTime" | "timezone" | "language">
>;

let csrfToken: string | null = null;

async function fetchCsrfToken(): Promise<string> {
  const res = await fetch("/auth/csrf-token", { credentials: "include" });
  if (!res.ok) {
    throw new Error(getT().common.csrfFailed(res.status));
  }

  const body: unknown = await res.json();
  if (
    typeof body !== "object" ||
    body === null ||
    !("csrfToken" in body) ||
    typeof body.csrfToken !== "string"
  ) {
    throw new Error(getT().common.csrfInvalid);
  }

  csrfToken = body.csrfToken;
  return csrfToken;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * New accounts start with the time zone of the browser. The consent page for
 * AI assistants must open again after the login.
 */
export function loginUrl(): string {
  const { pathname, search } = window.location;
  const params = new URLSearchParams({ timezone: browserTimeZone() });
  if (pathname === "/connect") params.set("returnTo", pathname + search);
  return `/auth/login?${params}`;
}

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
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
      // Error messages of the server are shown in the language of the app
      "Accept-Language": getLanguage(),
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
    throw new ApiError(
      res.status,
      body.error || getT().common.requestFailed(res.status),
    );
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Load items without those the user has just deleted (see undoDelete.ts). */
async function requestItems(path: string): Promise<Item[]> {
  const items = await request<Item[]>(path);
  return items.filter((item) => !isDeleted(item.id));
}

async function sendDelete(id: string, leaving: boolean) {
  try {
    // keepalive lets the request finish after the page was closed
    await request<void>(`/api/items/${id}`, {
      method: "DELETE",
      keepalive: leaving,
    });
  } catch (err) {
    // Already gone, e.g. deleted on another device or with its space
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  }
}

/** Run a mutation and broadcast an event afterwards so other views refresh. */
async function notifying<T>(promise: Promise<T>, notify: () => void) {
  const result = await promise;
  notify();
  return result;
}

export const api = {
  me: () => request<User>("/auth/me"),
  logout: async () => {
    await flushDeletes();
    return request("/auth/logout", { method: "POST" });
  },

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
      return requestItems(`/api/items${query ? `?${query}` : ""}`);
    },
    priority: () => requestItems("/api/items/priority"),
    /** Open tasks due on/before `date` (local "YYYY-MM-DD") or starred. */
    today: (date: string) =>
      requestItems(`/api/items/today?date=${encodeURIComponent(date)}`),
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
    search: async (text: string) => {
      const { items, hasMore } = await request<{
        items: Item[];
        hasMore: boolean;
      }>(`/api/items/search?q=${encodeURIComponent(text)}`);
      return { items: items.filter((item) => !isDeleted(item.id)), hasMore };
    },
    update: (id: string, data: ItemPatch) =>
      notifying(
        request<Item>(`/api/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify(data),
        }),
        notifyItemsChanged,
      ),
    /** Hides the item now and deletes it once it can no longer be undone. */
    remove: async (id: string) => {
      // While the page closes there is no time left to fetch the token
      if (!csrfToken) await fetchCsrfToken();
      deleteLater(id, sendDelete);
    },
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
    setAccess: (id: string, access: McpAccess) =>
      request<McpAccess>(`/api/connections/${id}/access`, {
        method: "PUT",
        body: JSON.stringify(access),
      }),
    decide: (data: {
      request: string;
      allow: boolean;
      scope: McpScope;
      access: McpAccess;
    }) =>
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
