import { createHash, randomBytes } from "node:crypto";
import type { OAuthRegisteredClientsStore } from "@modelcontextprotocol/sdk/server/auth/clients.js";
import { InvalidClientMetadataError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";
import { z } from "zod";
import { sign, unsign } from "./signed";

// Dynamic client registration (RFC 7591) with stateless client ids: the id
// itself carries the signed name and redirect URIs. Clients are always public
// (PKCE, no secret), and access is only ever granted by the user's consent.

const PURPOSE = "mcp-client";
const MAX_CLIENT_LENGTH = 2000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const BLOCKED_SCHEMES = new Set([
  "about:",
  "blob:",
  "data:",
  "file:",
  "filesystem:",
  "ftp:",
  "javascript:",
  "vbscript:",
  "view-source:",
  "ws:",
  "wss:",
]);

const clientSchema = z.object({
  /** random, so that two installations never share an id */
  id: z.string(),
  name: z.string(),
  uris: z.array(z.string()),
});

/** HTTPS, plain HTTP only on the user's own machine, or an app's own scheme. */
function isAllowedRedirectUri(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return LOOPBACK_HOSTS.has(url.hostname);
  return !BLOCKED_SCHEMES.has(url.protocol);
}

/** Removes control and text-direction characters that could disguise a name. */
function cleanName(name: string | undefined): string {
  const cleaned = (name ?? "")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "")
    .trim();
  return Array.from(cleaned).slice(0, 80).join("") || "Unbekannte App";
}

function toClient(
  clientId: string,
  name: string,
  uris: string[],
): OAuthClientInformationFull {
  return {
    client_id: clientId,
    client_name: name,
    redirect_uris: uris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
  };
}

export const clientsStore: OAuthRegisteredClientsStore = {
  getClient(clientId) {
    const parsed = clientSchema.safeParse(unsign(PURPOSE, clientId));
    if (!parsed.success) return undefined;
    return toClient(clientId, parsed.data.name, parsed.data.uris);
  },

  registerClient(metadata) {
    const uris = metadata.redirect_uris;
    if (uris.length === 0 || !uris.every(isAllowedRedirectUri)) {
      throw new InvalidClientMetadataError("Unsupported redirect_uris");
    }
    const name = cleanName(metadata.client_name);
    const clientId = sign(PURPOSE, {
      id: randomBytes(9).toString("base64url"),
      name,
      uris,
    });
    if (clientId.length > MAX_CLIENT_LENGTH) {
      throw new InvalidClientMetadataError("Client metadata is too large");
    }
    return toClient(clientId, name, uris);
  },
};

/** Short, fixed-length form of a client id for storing and comparing. */
export function hashClientId(clientId: string): string {
  return createHash("sha256").update(clientId).digest("hex");
}
