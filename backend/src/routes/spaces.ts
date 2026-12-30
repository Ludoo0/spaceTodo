import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { Space } from "@/config/db.ts";
import { requestMessages } from "@/i18n.ts";
import { requireAuth } from "@/middleware/requireAuth";
import {
  createSpaceSchema,
  returnValidationError,
  updateSpaceSchema,
} from "@/validation/schemas.ts";

const router = Router();
router.use(requireAuth);

// List all spaces of the current user
router.get("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const spaces = await Space.findAll({
    where: { ownerId: userId },
    order: [["position", "ASC"]],
  });
  res.json(spaces);
});

router.post("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = createSpaceSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  const { name, color, icon } = parsed.data;

  const count = await Space.count({ where: { ownerId: userId } });
  const space = await Space.create({
    id: uuidv4(),
    name,
    color,
    icon,
    position: count,
    ownerId: userId,
  });
  res.status(201).json(space);
});

async function loadOwnedSpace(userId: string, spaceId: string) {
  return Space.findOne({ where: { id: spaceId, ownerId: userId } });
}

router.patch("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const space = await loadOwnedSpace(userId, req.params.id);
  if (!space) {
    return res
      .status(404)
      .json({ error: requestMessages(req).errors.spaceNotFound });
  }

  const parsed = updateSpaceSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { name, color, icon, position } = parsed.data;

  const updated = await space.update({
    ...(name !== undefined ? { name } : {}),
    ...(color !== undefined ? { color } : {}),
    ...(icon !== undefined ? { icon } : {}),
    ...(position !== undefined ? { position } : {}),
  });
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const space = await loadOwnedSpace(userId, req.params.id);
  if (!space) {
    return res
      .status(404)
      .json({ error: requestMessages(req).errors.spaceNotFound });
  }
  await space.destroy();
  res.status(204).end();
});

export default router;
