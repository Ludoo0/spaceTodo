import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { ApiKey } from "@/config/db.ts";
import { requireAuth } from "@/middleware/requireAuth";
import { generateApiKey } from "@/security/apiKeys";
import {
  createApiKeySchema,
  returnValidationError,
} from "@/validation/schemas.ts";

// Managing personal API keys is only possible with a browser session
// (and CSRF token), never with an API key itself.
const router = Router();
router.use(requireAuth);

const MAX_KEYS_PER_USER = 20;

function toPublic(key: ApiKey) {
  return {
    id: key.id,
    name: key.name,
    scope: key.scope,
    prefix: key.prefix,
    createdAt: key.createdAt,
    lastUsedAt: key.lastUsedAt,
    expiresAt: key.expiresAt,
  };
}

router.get("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const keys = await ApiKey.findAll({
    where: { userId },
    order: [["createdAt", "DESC"]],
  });
  res.json(keys.map(toPublic));
});

router.post("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = createApiKeySchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { name, scope, expiresInDays } = parsed.data;

  const count = await ApiKey.count({ where: { userId } });
  if (count >= MAX_KEYS_PER_USER) {
    return res.status(400).json({
      error: `Höchstens ${MAX_KEYS_PER_USER} API-Keys. Lösche zuerst einen alten.`,
    });
  }

  const { key, tokenHash, prefix } = generateApiKey();
  const apiKey = await ApiKey.create({
    id: uuidv4(),
    userId,
    name,
    scope,
    tokenHash,
    prefix,
    expiresAt: expiresInDays
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null,
  });

  // The plain key is returned exactly once and never stored.
  res.status(201).json({ ...toPublic(apiKey), key });
});

router.delete("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const deleted = await ApiKey.destroy({
    where: { id: req.params.id, userId },
  });
  if (!deleted)
    return res.status(404).json({ error: "API-Key nicht gefunden" });
  res.status(204).end();
});

export default router;
