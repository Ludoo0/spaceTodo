import { createHash, randomBytes } from "node:crypto";
import type { OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { Op, type Transaction } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import {
  McpConnection,
  type McpScope,
  McpToken,
  type McpTokenKind,
  sequelize,
} from "@/config/db.ts";
import { type AccessSettings, saveAccess } from "@/services/access.ts";

// Access tokens are short-lived, refresh tokens are replaced on every use.
// Only SHA-256 hashes are stored. Prefixes make leaked tokens easy to spot.
const PREFIX: Record<McpTokenKind, string> = {
  access: "sta_",
  refresh: "str_",
};
const ACCESS_TTL_MS = 60 * 60 * 1000;
const REFRESH_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * A replaced refresh token still works this long. Several sessions of one
 * assistant share their login and may refresh at the same moment.
 */
const REUSE_GRACE_MS = 60 * 1000;

/** lastUsedAt is written at most this often, to keep requests cheap. */
const LAST_USED_RESOLUTION_MS = 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** "write" includes reading. */
export function toScopes(scope: McpScope): McpScope[] {
  return scope === "write" ? ["read", "write"] : ["read"];
}

async function issueTokens(
  connection: McpConnection,
  transaction: Transaction,
): Promise<OAuthTokens> {
  const create = async (kind: McpTokenKind, ttl: number) => {
    const token = `${PREFIX[kind]}${randomBytes(32).toString("base64url")}`;
    await McpToken.create(
      {
        tokenHash: hashToken(token),
        connectionId: connection.id,
        kind,
        expiresAt: new Date(Date.now() + ttl),
      },
      { transaction },
    );
    return token;
  };
  return {
    access_token: await create("access", ACCESS_TTL_MS),
    refresh_token: await create("refresh", REFRESH_TTL_MS),
    token_type: "Bearer",
    expires_in: ACCESS_TTL_MS / 1000,
    scope: toScopes(connection.scope).join(" "),
  };
}

/** Removes expired tokens, and connections that can never be used again. */
async function cleanUp(): Promise<void> {
  await McpToken.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } });
  await McpConnection.destroy({
    where: {
      id: {
        [Op.notIn]: sequelize.literal(
          '(SELECT "connectionId" FROM "McpToken")',
        ),
      },
    },
  });
}

/** Creates a connection; an older one of the same client is replaced. */
export async function createConnection(data: {
  userId: string;
  clientHash: string;
  clientName: string;
  scope: McpScope;
  access: AccessSettings;
}): Promise<OAuthTokens> {
  const { access: settings, ...client } = data;
  const tokens = await sequelize.transaction(async (transaction) => {
    await McpConnection.destroy({
      where: { userId: data.userId, clientHash: data.clientHash },
      transaction,
    });
    const access = await saveAccess(client, settings, transaction);
    const connection = await McpConnection.create(
      { id: uuidv4(), ...client, accessId: access.id },
      { transaction },
    );
    return issueTokens(connection, transaction);
  });
  await cleanUp().catch((err) => {
    console.error("Could not remove old MCP tokens:", err);
  });
  return tokens;
}

async function findToken(
  token: string,
  kind?: McpTokenKind,
): Promise<{ row: McpToken; connection: McpConnection } | null> {
  const row = await McpToken.findOne({
    where: { tokenHash: hashToken(token), ...(kind ? { kind } : {}) },
  });
  if (!row || row.expiresAt.getTime() <= Date.now()) return null;
  const connection = await McpConnection.findByPk(row.connectionId);
  return connection ? { row, connection } : null;
}

/** Exchanges a refresh token for a new pair, or returns null if invalid. */
export async function refreshTokens(
  token: string,
  clientHash: string,
): Promise<OAuthTokens | null> {
  const found = await findToken(token, "refresh");
  if (!found || found.connection.clientHash !== clientHash) return null;
  const { row, connection } = found;

  // A long-replaced token shows up again: someone may have stolen it, so the
  // whole connection ends and the user has to sign in again.
  if (row.usedAt && Date.now() - row.usedAt.getTime() > REUSE_GRACE_MS) {
    console.warn(
      `MCP-Verbindung ${connection.id} beendet: altes Token benutzt`,
    );
    await connection.destroy();
    return null;
  }

  return sequelize.transaction(async (transaction) => {
    await McpToken.update(
      { usedAt: new Date() },
      { where: { tokenHash: row.tokenHash, usedAt: null }, transaction },
    );
    return issueTokens(connection, transaction);
  });
}

/** Returns the connection an access token belongs to, or null. */
export async function verifyAccess(
  token: string,
): Promise<{ connection: McpConnection; expiresAt: Date } | null> {
  const found = await findToken(token, "access");
  if (!found) return null;
  const { row, connection } = found;

  const now = Date.now();
  if (
    !connection.lastUsedAt ||
    now - connection.lastUsedAt.getTime() > LAST_USED_RESOLUTION_MS
  ) {
    // A failed update must not fail the request.
    await connection.update({ lastUsedAt: new Date(now) }).catch((err) => {
      console.error("Could not save lastUsedAt:", err);
    });
  }
  return { connection, expiresAt: row.expiresAt };
}

/** Ends the connection a token belongs to (sign-out in the client). */
export async function revokeByToken(
  token: string,
  clientHash: string,
): Promise<void> {
  const found = await findToken(token);
  if (found?.connection.clientHash === clientHash) {
    await found.connection.destroy();
  }
}
