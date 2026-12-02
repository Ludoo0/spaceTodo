import { Router } from "express";
import type { WhereOptions } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import { Item, type ItemKind, Space } from "@/config/db.ts";
import { requireAuth } from "@/middleware/requireAuth";
import {
  createItemSchema,
  listItemsQuerySchema,
  returnValidationError,
  updateItemSchema,
} from "@/validation/schemas.ts";

const router = Router();
router.use(requireAuth);

const SPACE_ATTRIBUTES = ["id", "name", "color", "icon"];

async function loadOwnedSpace(userId: string, spaceId: string) {
  return Space.findOne({ where: { id: spaceId, ownerId: userId } });
}

async function loadOwnedItem(userId: string, itemId: string) {
  return Item.findOne({ where: { id: itemId, ownerId: userId } });
}

async function nextPosition(
  ownerId: string,
  spaceId: string | null,
  kind: ItemKind,
) {
  return Item.count({ where: { ownerId, spaceId, kind } });
}

// List items, optionally filtered by kind and/or space
router.get("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = listItemsQuerySchema.safeParse(req.query);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { kind, spaceId } = parsed.data;

  const where: WhereOptions = { ownerId: userId };
  if (kind) Object.assign(where, { kind });
  if (spaceId) Object.assign(where, { spaceId });

  const items = await Item.findAll({
    where,
    order:
      kind === "inbox"
        ? [["createdAt", "ASC"]]
        : [
            ["done", "ASC"],
            ["position", "ASC"],
            ["createdAt", "ASC"],
          ],
  });
  res.json(items);
});

// Open, prioritized tasks across ALL spaces - used on the home page
router.get("/priority", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const items = await Item.findAll({
    where: { ownerId: userId, kind: "task", priority: true, done: false },
    include: [{ association: "space", attributes: SPACE_ATTRIBUTES }],
    order: [
      ["position", "ASC"],
      ["createdAt", "ASC"],
    ],
  });
  res.json(items);
});

router.post("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = createItemSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { title, body, kind } = parsed.data;

  let spaceId: string | null = null;
  if (kind !== "inbox") {
    if (!parsed.data.spaceId) {
      return res.status(400).json({ error: "Space fehlt" });
    }
    const space = await loadOwnedSpace(userId, parsed.data.spaceId);
    if (!space) return res.status(404).json({ error: "Space nicht gefunden" });
    spaceId = space.id;
  }

  const item = await Item.create({
    id: uuidv4(),
    ownerId: userId,
    spaceId,
    kind,
    title,
    body: body ?? null,
    position: await nextPosition(userId, spaceId, kind),
  });
  res.status(201).json(item);
});

router.patch("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const item = await loadOwnedItem(userId, req.params.id);
  if (!item) return res.status(404).json({ error: "Eintrag nicht gefunden" });

  const parsed = updateItemSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { title, body, done, priority, position } = parsed.data;

  const kind = parsed.data.kind ?? item.kind;
  let spaceId =
    parsed.data.spaceId !== undefined ? parsed.data.spaceId : item.spaceId;

  if (kind === "inbox") {
    spaceId = null;
  } else {
    if (!spaceId) return res.status(400).json({ error: "Space fehlt" });
    if (spaceId !== item.spaceId) {
      const space = await loadOwnedSpace(userId, spaceId);
      if (!space) {
        return res.status(404).json({ error: "Space nicht gefunden" });
      }
    }
  }

  const moved = kind !== item.kind || spaceId !== item.spaceId;

  const updated = await item.update({
    title: title ?? item.title,
    ...(body !== undefined ? { body } : {}),
    kind,
    spaceId,
    ...(priority !== undefined ? { priority } : {}),
    ...(done !== undefined && done !== item.done
      ? { done, completedAt: done ? new Date() : null }
      : {}),
    ...(position !== undefined
      ? { position }
      : moved
        ? { position: await nextPosition(userId, spaceId, kind) }
        : {}),
    updatedAt: new Date(),
  });
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const item = await loadOwnedItem(userId, req.params.id);
  if (!item) return res.status(404).json({ error: "Eintrag nicht gefunden" });
  await item.destroy();
  res.status(204).end();
});

export default router;
