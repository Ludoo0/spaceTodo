import { Router } from "express";
import { McpClientAccess, McpConnection, sequelize } from "@/config/db.ts";
import { requestMessages } from "@/i18n.ts";
import { requireAuth } from "@/middleware/requireAuth";
import { createCode, readRequest } from "@/oauth/requests";
import {
  type AccessSettings,
  previousAccess,
  saveAccess,
  toAccessSettings,
} from "@/services/access.ts";
import {
  accessSchema,
  decideConnectionSchema,
  returnValidationError,
} from "@/validation/schemas.ts";

// Connected AI assistants: the consent page (/connect) and the list in the
// settings. Only reachable with a browser session, never with an MCP token.
const router = Router();
router.use(requireAuth);

const NO_ACCESS: AccessSettings = {
  mode: "selected",
  inbox: { read: false, write: false },
  spaces: [],
};

router.get("/", async (req, res) => {
  const connections = await McpConnection.findAll({
    where: { userId: req.session.userId as string },
    include: [{ association: "access", include: [{ association: "spaces" }] }],
    order: [["createdAt", "DESC"]],
  });
  res.json(
    connections.map((c) => ({
      id: c.id,
      name: c.clientName,
      scope: c.scope,
      access: c.access ? toAccessSettings(c.access) : NO_ACCESS,
      createdAt: c.createdAt,
      lastUsedAt: c.lastUsedAt,
    })),
  );
});

// What the consent page shows
router.get("/request", async (req, res) => {
  const request = readRequest(String(req.query.request ?? ""));
  if (!request) {
    return res
      .status(400)
      .json({ error: requestMessages(req).errors.requestExpired });
  }
  const url = new URL(request.redirectUri);
  const previous = await previousAccess(
    req.session.userId as string,
    request.clientHash,
    request.clientName,
  );
  res.json({
    clientName: request.clientName,
    scope: request.scope,
    // Suggested again, so that reconnecting does not lift earlier limits
    previous: previous && {
      scope: previous.scope,
      access: toAccessSettings(previous),
    },
    redirectTarget: url.host || url.protocol,
  });
});

// The user's decision. Protected by the CSRF token like every other POST.
router.post("/decision", (req, res) => {
  const parsed = decideConnectionSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const request = readRequest(parsed.data.request);
  if (!request) {
    return res
      .status(400)
      .json({ error: requestMessages(req).errors.requestExpired });
  }

  const url = new URL(request.redirectUri);
  if (parsed.data.allow) {
    // Never more than the client asked for
    const scope = request.scope === "read" ? "read" : parsed.data.scope;
    const userId = req.session.userId as string;
    url.searchParams.set(
      "code",
      createCode(userId, scope, parsed.data.access, request),
    );
  } else {
    url.searchParams.set("error", "access_denied");
  }
  if (request.state !== undefined) {
    url.searchParams.set("state", request.state);
  }
  res.json({ redirectTo: url.href });
});

// Applies immediately, also to tokens that were already issued
router.put("/:id/access", async (req, res) => {
  const parsed = accessSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  const access = await sequelize.transaction(async (transaction) => {
    const connection = await McpConnection.findOne({
      where: { id: req.params.id, userId: req.session.userId as string },
      transaction,
      lock: transaction.LOCK.SHARE,
    });
    if (!connection) return null;
    const { id } = await saveAccess(connection, parsed.data, transaction);
    return McpClientAccess.findByPk(id, {
      include: [{ association: "spaces" }],
      transaction,
    });
  });
  if (!access)
    return res
      .status(404)
      .json({ error: requestMessages(req).errors.connectionNotFound });
  res.json(toAccessSettings(access));
});

router.delete("/:id", async (req, res) => {
  const deleted = await McpConnection.destroy({
    where: { id: req.params.id, userId: req.session.userId as string },
  });
  if (!deleted)
    return res
      .status(404)
      .json({ error: requestMessages(req).errors.connectionNotFound });
  res.status(204).end();
});

export default router;
