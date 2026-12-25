import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import type { Express } from "express";
import { env } from "@/config/env";
import { createOAuthProvider } from "@/oauth/provider";
import { createMcpRouter } from "./router";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Adds /mcp and the OAuth endpoints that MCP clients use to sign in. */
export function mountMcp(app: Express, allowedOrigins: string[]): void {
  const appUrl = new URL("/", env.FRONTEND_URL);
  if (appUrl.protocol !== "https:" && !LOCAL_HOSTS.has(appUrl.hostname)) {
    // OAuth sends tokens over the wire, so the SDK refuses plain HTTP
    console.warn("MCP-Server deaktiviert: FRONTEND_URL braucht HTTPS.");
    return;
  }
  const mcpUrl = new URL("/mcp", appUrl);
  const provider = createOAuthProvider(appUrl, mcpUrl);

  // Behind several proxies all clients can share one IP address, so these
  // limits are higher than the SDK defaults to not lock out real users.
  app.use(
    mcpAuthRouter({
      provider,
      issuerUrl: appUrl,
      resourceServerUrl: mcpUrl,
      resourceName: "SpaceTodo",
      scopesSupported: ["read", "write"],
      authorizationOptions: { rateLimit: { limit: 300 } },
      clientRegistrationOptions: { rateLimit: { limit: 100 } },
      tokenOptions: { rateLimit: { limit: 600 } },
      revocationOptions: { rateLimit: { limit: 300 } },
    }),
  );
  app.use(
    "/mcp",
    createMcpRouter({ allowedOrigins, verifier: provider, mcpUrl }),
  );
}
