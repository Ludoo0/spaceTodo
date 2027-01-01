import { type Request, type Response, Router } from "express";
import { Op, type WhereOptions } from "sequelize";
import { Item, sequelize } from "@/config/db.ts";
import { requestMessages } from "@/i18n.ts";
import { requireAuth } from "@/middleware/requireAuth";
import { fullAccess } from "@/services/access.ts";
import {
  containsText,
  createItem,
  deleteItem,
  loadItem,
  ServiceError,
  updateItem,
} from "@/services/items.ts";
import {
  createItemSchema,
  listItemsQuerySchema,
  returnValidationError,
  searchQuerySchema,
  todayQuerySchema,
  updateItemSchema,
} from "@/validation/schemas.ts";

const router = Router();
router.use(requireAuth);

const SPACE_ATTRIBUTES = ["id", "name", "color", "icon"];
const SEARCH_LIMIT = 50;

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

// Today view: open tasks that are due (today or overdue) or marked important.
// The client sends its local date so "today" matches the user's day.
router.get("/today", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = todayQuerySchema.safeParse(req.query);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  const items = await Item.findAll({
    where: {
      ownerId: userId,
      kind: "task",
      done: false,
      [Op.or]: [
        { dueDate: { [Op.lte]: parsed.data.date } },
        { priority: true },
      ],
    },
    include: [{ association: "space", attributes: SPACE_ATTRIBUTES }],
    order: [
      [sequelize.literal('"Item"."dueDate" IS NULL'), "ASC"],
      ["dueDate", "ASC"],
      [sequelize.literal('"Item"."dueTime" IS NULL'), "ASC"],
      ["dueTime", "ASC"],
      ["position", "ASC"],
    ],
  });
  res.json(items);
});

// Full-text search across all spaces and the inbox: open items first, then the
// most recently changed ones.
router.get("/search", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = searchQuerySchema.safeParse(req.query);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  const items = await Item.findAll({
    where: { ownerId: userId, ...containsText(parsed.data.q) },
    include: [{ association: "space", attributes: SPACE_ATTRIBUTES }],
    order: [
      ["done", "ASC"],
      ["updatedAt", "DESC"],
    ],
    limit: SEARCH_LIMIT + 1,
  });
  res.json({
    items: items.slice(0, SEARCH_LIMIT),
    hasMore: items.length > SEARCH_LIMIT,
  });
});

function sendServiceError(req: Request, res: Response, err: unknown) {
  if (err instanceof ServiceError) {
    return res
      .status(err.status)
      .json({ error: requestMessages(req).errors[err.key] });
  }
  throw err;
}

router.post("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = createItemSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  try {
    res.status(201).json(await createItem(fullAccess(userId), parsed.data));
  } catch (err) {
    return sendServiceError(req, res, err);
  }
});

router.patch("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  if (!(await loadItem(fullAccess(userId), req.params.id))) {
    return res
      .status(404)
      .json({ error: requestMessages(req).errors.itemNotFound });
  }
  const parsed = updateItemSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);

  try {
    const { item } = await updateItem(
      fullAccess(userId),
      req.params.id,
      parsed.data,
    );
    res.json(item);
  } catch (err) {
    return sendServiceError(req, res, err);
  }
});

router.delete("/:id", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  try {
    await deleteItem(fullAccess(userId), req.params.id);
    res.status(204).end();
  } catch (err) {
    return sendServiceError(req, res, err);
  }
});

export default router;
