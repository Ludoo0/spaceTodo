import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import type { OAuthTokenVerifier } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import { getOAuthProtectedResourceMetadataUrl } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { type Request, type Response, Router } from "express";
import rateLimit from "express-rate-limit";
import type { McpScope } from "@/config/db.ts";
import { createMcpServer } from "./server";

// MCP endpoint (Streamable HTTP, stateless). Authenticated only with
// an OAuth access token, never with the session cookie, so CSRF does not apply
// here. Mounted before the session middleware.

function jsonRpcError(
  res: Response,
  status: number,
  code: number,
  message: string,
) {
  res
    .status(status)
    .json({ jsonrpc: "2.0", error: { code, message }, id: null });
}

export function createMcpRouter(options: {
  allowedOrigins: string[];
  verifier: OAuthTokenVerifier;
  mcpUrl: URL;
}): Router {
  const { allowedOrigins, verifier, mcpUrl } = options;
  const router = Router();

  // Protection against DNS rebinding: browsers always send Origin, so only
  // accept browser requests from the app itself. Server-side clients
  // (Claude Code, claude.ai connectors, mcp-remote) send no Origin.
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      return jsonRpcError(res, 403, -32000, "Origin not allowed");
    }
    next();
  });

  // The 401 answer points clients to the OAuth metadata, which starts the
  // sign-in (e.g. /mcp in Claude Code).
  router.use(
    requireBearerAuth({
      verifier,
      expectedResource: mcpUrl,
      resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(mcpUrl),
    }),
  );

  router.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: 240,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) => req.auth?.clientId ?? req.ip ?? "anonymous",
      handler: (_req, res) =>
        jsonRpcError(
          res,
          429,
          -32000,
          "Too many requests. Please wait a moment.",
        ),
    }),
  );

  router.post("/", async (req: Request, res: Response) => {
    const auth = req.auth;
    const userId = auth?.extra?.userId;
    if (!auth || typeof userId !== "string") {
      return jsonRpcError(res, 401, -32001, "unauthenticated");
    }
    const scope: McpScope = auth.scopes.includes("write") ? "write" : "read";

    try {
      // A fresh server and transport per request (stateless mode) keeps
      // requests of different users and clients strictly apart.
      const server = createMcpServer({
        userId,
        connectionId: auth.clientId,
        scope,
      });
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      res.on("close", () => {
        transport.close();
        server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error("MCP request failed:", err);
      if (!res.headersSent) {
        jsonRpcError(res, 500, -32603, "Internal server error");
      }
    }
  });

  // Stateless mode: no server-to-client stream (GET) and no sessions (DELETE)
  const notAllowed = (_req: Request, res: Response) => {
    res.setHeader("Allow", "POST");
    jsonRpcError(res, 405, -32000, "Method not allowed.");
  };
  router.get("/", notAllowed);
  router.delete("/", notAllowed);

  return router;
}
