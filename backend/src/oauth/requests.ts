import { randomBytes } from "node:crypto";
import { z } from "zod";
import { MCP_SCOPES, type McpScope } from "@/config/db.ts";
import type { AccessSettings } from "@/services/access.ts";
import { sign, unsign } from "./signed";

// The way from "an assistant asks for access" to an authorization code:
//   /authorize -> signed request -> consent page (/connect) -> code

const PURPOSE = "mcp-request";
const REQUEST_TTL_MS = 15 * 60 * 1000;
const CODE_TTL_MS = 2 * 60 * 1000;

const requestSchema = z.object({
  clientHash: z.string(),
  clientName: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  state: z.string().optional(),
  /** The most the client asked for */
  scope: z.enum(MCP_SCOPES),
  expiresAt: z.number(),
});

export type AuthorizationRequest = z.infer<typeof requestSchema>;

export function signRequest(
  request: Omit<AuthorizationRequest, "expiresAt">,
): string {
  return sign(PURPOSE, { ...request, expiresAt: Date.now() + REQUEST_TTL_MS });
}

/** Returns the pending request, or null if it is forged or expired. */
export function readRequest(value: string): AuthorizationRequest | null {
  const parsed = requestSchema.safeParse(unsign(PURPOSE, value));
  if (!parsed.success || parsed.data.expiresAt <= Date.now()) return null;
  return parsed.data;
}

export interface CodeGrant {
  userId: string;
  scope: McpScope;
  access: AccessSettings;
  request: AuthorizationRequest;
  expiresAt: number;
}

// Codes live for two minutes and are used right away, so memory is enough:
// after a restart in between, the user simply connects again.
const codes = new Map<string, CodeGrant>();

export function createCode(
  userId: string,
  scope: McpScope,
  access: AccessSettings,
  request: AuthorizationRequest,
): string {
  const now = Date.now();
  for (const [code, grant] of codes) {
    if (grant.expiresAt <= now) codes.delete(code);
  }
  const code = randomBytes(32).toString("base64url");
  codes.set(code, {
    userId,
    scope,
    access,
    request,
    expiresAt: now + CODE_TTL_MS,
  });
  return code;
}

export function peekCode(code: string, clientHash: string): CodeGrant | null {
  const grant = codes.get(code);
  if (!grant || grant.expiresAt <= Date.now()) return null;
  return grant.request.clientHash === clientHash ? grant : null;
}

/** Like peekCode, but the code can never be used again. */
export function takeCode(code: string, clientHash: string): CodeGrant | null {
  const grant = peekCode(code, clientHash);
  if (grant) codes.delete(code);
  return grant;
}
