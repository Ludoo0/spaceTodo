import { createHash, randomBytes } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { v4 as uuidv4 } from "uuid";
import { Item, type ItemKind, Space, sequelize, User } from "@/config/db.ts";
import { mountMcp } from "@/mcp/mount.ts";
import connectionRoutes from "@/routes/connections.ts";
import itemRoutes from "@/routes/items.ts";
import type { AccessSettings } from "@/services/access.ts";

export const REDIRECT_URI = "http://localhost:9999/callback";

/** The app with its real MCP, OAuth and REST routes; only the login is faked. */
export async function startApp(): Promise<{ url: string; server: Server }> {
  await sequelize.sync({ force: true });
  const app = express();
  app.use(express.json());
  mountMcp(app, ["http://localhost:5173"]);
  app.use((req, _res, next) => {
    // biome-ignore lint/suspicious/noExplicitAny: minimal stand-in for a session
    (req as any).session = { userId: req.headers["x-test-user"] };
    next();
  });
  app.use("/api/connections", connectionRoutes);
  app.use("/api/items", itemRoutes);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, server };
}

export async function createUser(): Promise<User> {
  const id = uuidv4();
  return User.create({ id, oidcSub: id, timezone: "UTC" });
}

export async function createSpace(user: User, name: string): Promise<Space> {
  return Space.create({ id: uuidv4(), name, ownerId: user.id });
}

export async function createItem(
  user: User,
  space: Space | null,
  title: string,
  extra: Partial<{
    kind: ItemKind;
    dueDate: string;
    recurrence: string;
    priority: boolean;
    updatedAt: Date;
    body: string;
  }> = {},
): Promise<Item> {
  return Item.create({
    id: uuidv4(),
    ownerId: user.id,
    spaceId: space?.id ?? null,
    kind: space ? "task" : "inbox",
    title,
    ...extra,
  });
}

export function selected(
  spaces: [Space, "read" | "write"][],
  inbox: "none" | "read" | "write" = "none",
): AccessSettings {
  return {
    mode: "selected",
    inbox: { read: inbox !== "none", write: inbox === "write" },
    spaces: spaces.map(([space, right]) => ({
      id: space.id,
      read: true,
      write: right === "write",
    })),
  };
}

export const ALL: AccessSettings = {
  mode: "all",
  inbox: { read: false, write: false },
  spaces: [],
};

export interface Tokens {
  access_token: string;
  refresh_token: string;
}

/** The calls of one user's browser and assistants. */
export class Api {
  constructor(readonly url: string) {}

  /** A REST request in the browser session of a user. */
  async rest(user: User, method: string, path: string, body?: unknown) {
    const res = await fetch(this.url + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Test-User": user.id,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async register(name = "Test Client"): Promise<string> {
    const res = await fetch(`${this.url}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: name,
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      }),
    });
    return ((await res.json()) as { client_id: string }).client_id;
  }

  /** Starts a sign-in and returns the request token for the consent page. */
  async authorize(clientId: string, scope?: "read") {
    const verifier = randomBytes(32).toString("base64url");
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_URI,
      response_type: "code",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      ...(scope ? { scope } : {}),
    });
    const res = await fetch(`${this.url}/authorize?${params}`, {
      redirect: "manual",
    });
    const location = new URL(res.headers.get("location") ?? "");
    return { verifier, request: location.searchParams.get("request") ?? "" };
  }

  /** The whole OAuth sign-in with the given choice on the consent page. */
  async connect(
    user: User,
    access: AccessSettings,
    options: { clientId?: string; scope?: "read" | "write" } = {},
  ): Promise<Tokens & { clientId: string; connectionId: string }> {
    const clientId = options.clientId ?? (await this.register());
    const { verifier, request } = await this.authorize(clientId);
    const decision = await this.rest(
      user,
      "POST",
      "/api/connections/decision",
      { request, allow: true, scope: options.scope ?? "write", access },
    );
    const code = new URL(decision.body.redirectTo).searchParams.get("code");
    const tokens = await this.token({
      grant_type: "authorization_code",
      client_id: clientId,
      code: code ?? "",
      code_verifier: verifier,
      redirect_uri: REDIRECT_URI,
    });
    const list = await this.rest(user, "GET", "/api/connections");
    return { ...tokens, clientId, connectionId: list.body[0].id };
  }

  async token(params: Record<string, string>): Promise<Tokens> {
    const res = await fetch(`${this.url}/token`, {
      method: "POST",
      body: new URLSearchParams(params),
    });
    if (!res.ok) throw new Error(`/token: ${res.status} ${await res.text()}`);
    return (await res.json()) as Tokens;
  }

  /** Calls an MCP tool; `data` is the parsed result, `text` the raw one. */
  async tool(
    token: string,
    name: string,
    args: Record<string, unknown> = {},
    // biome-ignore lint/suspicious/noExplicitAny: every tool has its own shape
  ): Promise<{ isError: boolean; text: string; data: any }> {
    const result = await this.mcp(token, "tools/call", {
      name,
      arguments: args,
    });
    const text: string = result.content[0].text;
    const isError = result.isError === true;
    return { isError, text, data: isError ? null : JSON.parse(text) };
  }

  async mcp(token: string, method: string, params: Record<string, unknown>) {
    const res = await fetch(`${this.url}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!res.ok) throw new Error(`/mcp: ${res.status}`);
    // biome-ignore lint/suspicious/noExplicitAny: JSON-RPC result
    return ((await res.json()) as { result: any }).result;
  }
}
