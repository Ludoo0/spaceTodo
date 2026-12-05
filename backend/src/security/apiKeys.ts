import { createHash, randomBytes } from "node:crypto";
import { InvalidTokenError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { OAuthTokenVerifier } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { ApiKey, type ApiKeyScope } from "@/config/db.ts";

// Personal API keys look like "st_<43 base64url chars>" (256 bit of entropy).
// The prefix makes leaked keys easy to recognise for secret scanners.
const KEY_PREFIX = "st_";
const KEY_PATTERN = /^st_[A-Za-z0-9_-]{43}$/;

/** lastUsedAt is written at most this often per key, to keep requests cheap. */
const LAST_USED_RESOLUTION_MS = 60 * 1000;

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): {
  key: string;
  tokenHash: string;
  prefix: string;
} {
  const key = `${KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { key, tokenHash: hashApiKey(key), prefix: key.slice(0, 10) };
}

export interface ApiKeyAuth {
  userId: string;
  keyId: string;
  scope: ApiKeyScope;
  expiresAt: Date | null;
}

/** Returns the key's owner and scope, or null for unknown/expired keys. */
export async function verifyApiKey(key: string): Promise<ApiKeyAuth | null> {
  if (!KEY_PATTERN.test(key)) return null;

  // Looked up by hash: the stored value never equals the presented secret,
  // so a timing difference in the index lookup reveals nothing useful.
  const apiKey = await ApiKey.findOne({
    where: { tokenHash: hashApiKey(key) },
  });
  if (!apiKey) return null;
  if (apiKey.expiresAt && apiKey.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  const now = Date.now();
  if (
    !apiKey.lastUsedAt ||
    now - apiKey.lastUsedAt.getTime() > LAST_USED_RESOLUTION_MS
  ) {
    // Awaited so the settings page shows it right away (at most one write
    // per key and minute); a failed update must not fail the request.
    await apiKey.update({ lastUsedAt: new Date(now) }).catch((err) => {
      console.error("lastUsedAt konnte nicht gespeichert werden:", err);
    });
  }

  return {
    userId: apiKey.userId,
    keyId: apiKey.id,
    scope: apiKey.scope,
    expiresAt: apiKey.expiresAt,
  };
}

/** Token verifier for the MCP SDK's requireBearerAuth middleware. */
export const apiKeyVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const auth = await verifyApiKey(token);
    if (!auth)
      throw new InvalidTokenError("Ungültiger oder abgelaufener API-Key");

    // "write" includes reading
    const scopes = auth.scope === "write" ? ["read", "write"] : ["read"];
    return {
      token,
      clientId: auth.keyId,
      scopes,
      // The SDK requires an expiry. Keys are re-checked on every request, so
      // keys without an expiry date simply report "valid for the next hour".
      expiresAt: Math.floor(
        (auth.expiresAt?.getTime() ?? Date.now() + 60 * 60 * 1000) / 1000,
      ),
      extra: { userId: auth.userId },
    };
  },
};
