import {
  InvalidGrantError,
  InvalidRequestError,
  InvalidScopeError,
  InvalidTargetError,
  InvalidTokenError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { OAuthServerProvider } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import { clientsStore, hashClientId } from "./clients";
import { peekCode, signRequest, takeCode } from "./requests";
import {
  createConnection,
  refreshTokens,
  revokeByToken,
  toScopes,
  verifyAccess,
} from "./tokens";

const MAX_STATE_LENGTH = 2000;

/**
 * OAuth 2.1 authorization server for MCP clients. The user signs in with the
 * normal SpaceTodo login (OIDC) and then allows the access on /connect.
 */
export function createOAuthProvider(
  appUrl: URL,
  mcpUrl: URL,
): OAuthServerProvider {
  // Tokens are only issued for this MCP server (RFC 8707)
  const checkResource = (resource: URL | undefined) => {
    if (resource && resource.href.replace(/\/$/, "") !== mcpUrl.href) {
      throw new InvalidTargetError("Unknown resource");
    }
  };

  return {
    clientsStore,

    async authorize(client, params, res) {
      checkResource(params.resource);
      if (!/^[A-Za-z0-9_-]{43}$/.test(params.codeChallenge)) {
        throw new InvalidRequestError("Invalid code_challenge");
      }
      if ((params.state?.length ?? 0) > MAX_STATE_LENGTH) {
        throw new InvalidRequestError("state is too long");
      }

      // Without a scope the client leaves the choice to the user. Unknown
      // scopes (e.g. offline_access) are ignored.
      const scopes = (params.scopes ?? []).filter(Boolean);
      const wantsWrite = scopes.length === 0 || scopes.includes("write");
      if (!wantsWrite && !scopes.includes("read")) {
        throw new InvalidScopeError("Supported scopes: read, write");
      }

      const url = new URL("/connect", appUrl);
      url.searchParams.set(
        "request",
        signRequest({
          clientHash: hashClientId(client.client_id),
          clientName: client.client_name ?? "Unknown app",
          redirectUri: params.redirectUri,
          codeChallenge: params.codeChallenge,
          state: params.state,
          scope: wantsWrite ? "write" : "read",
        }),
      );
      res.redirect(302, url.href);
    },

    async challengeForAuthorizationCode(client, code) {
      const grant = peekCode(code, hashClientId(client.client_id));
      if (!grant) throw new InvalidGrantError("Invalid or expired code");
      return grant.request.codeChallenge;
    },

    async exchangeAuthorizationCode(
      client,
      code,
      _codeVerifier,
      redirectUri,
      resource,
    ) {
      checkResource(resource);
      const grant = takeCode(code, hashClientId(client.client_id));
      if (!grant) throw new InvalidGrantError("Invalid or expired code");
      if (
        redirectUri !== undefined &&
        redirectUri !== grant.request.redirectUri
      ) {
        throw new InvalidGrantError("redirect_uri does not match");
      }
      return createConnection({
        userId: grant.userId,
        clientHash: grant.request.clientHash,
        clientName: grant.request.clientName,
        scope: grant.scope,
        access: grant.access,
      });
    },

    // Requested scopes are ignored: the response always states the scope the
    // user granted, which a refresh can never extend.
    async exchangeRefreshToken(client, refreshToken, _scopes, resource) {
      checkResource(resource);
      const tokens = await refreshTokens(
        refreshToken,
        hashClientId(client.client_id),
      );
      if (!tokens) throw new InvalidGrantError("Invalid or expired token");
      return tokens;
    },

    async verifyAccessToken(token) {
      const access = await verifyAccess(token);
      if (!access) throw new InvalidTokenError("Invalid or expired token");
      const { connection, expiresAt } = access;
      return {
        token,
        clientId: connection.id,
        scopes: toScopes(connection.scope),
        expiresAt: Math.floor(expiresAt.getTime() / 1000),
        resource: mcpUrl,
        extra: { userId: connection.userId },
      };
    },

    async revokeToken(client, request) {
      await revokeByToken(request.token, hashClientId(client.client_id));
    },
  };
}
