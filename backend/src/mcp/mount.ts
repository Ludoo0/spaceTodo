import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import type { Express, NextFunction, Request, Response } from "express";
import { env } from "@/config/env";
import { createOAuthProvider } from "@/oauth/provider";
import { createMcpRouter } from "./router";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * Sends responses chunked instead of with a Content-Length. Norton 360 (and
 * maybe other web filters) corrupts MCP responses with a Content-Length; it
 * recognises them by a URL ending in /mcp or an MCP-Protocol-Version header.
 * Clients on such computers could otherwise never sign in.
 */
function sendChunked(_req: Request, res: Response, next: NextFunction) {
  // The MCP SDK passes its headers, including the length, to writeHead
  const writeHead = res.writeHead;
  res.writeHead = ((...args: unknown[]) => {
    for (const headers of args) {
      if (typeof headers !== "object" || headers === null) continue;
      for (const name of Object.keys(headers)) {
        if (name.toLowerCase() === "content-length") {
          delete (headers as Record<string, unknown>)[name];
        }
      }
    }
    res.removeHeader("Content-Length");
    return Reflect.apply(writeHead, res, args);
  }) as typeof writeHead;

  // Express sets the length with setHeader before it calls end
  const end = res.end;
  res.end = ((...args: unknown[]) => {
    if (!res.headersSent) {
      res.removeHeader("Content-Length");
      res.flushHeaders();
    }
    return Reflect.apply(end, res, args);
  }) as typeof end;
  next();
}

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

  app.use(
    ["/mcp", "/.well-known", "/register", "/token", "/revoke"],
    sendChunked,
  );

  // Counted per IP address, which needs the right TRUST_PROXY. Higher than the
  // SDK defaults, because assistants behind one router share an address.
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
