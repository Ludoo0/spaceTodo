import { Op, type WhereOptions } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import { Item, type ItemKind, Space, sequelize, User } from "@/config/db.ts";
import { type ErrorKey, messages } from "@/i18n.ts";
import {
  localDate,
  nextDueDate,
  type Recurrence,
} from "@/services/recurrence.ts";
import type { createItemSchema } from "@/validation/schemas.ts";

// Item logic shared by the REST routes and the MCP server, so both paths
// apply the same rules (ownership, inbox has no space, due time needs a date).

/**
 * An expected failure with an HTTP status. The key selects the translated
 * message for the app; `message` itself is English (used by the MCP server).
 */
export class ServiceError extends Error {
  constructor(
    readonly status: number,
    readonly key: ErrorKey,
  ) {
    super(messages.en.errors[key]);
  }
}

export type CreateItemInput = z.infer<typeof createItemSchema>;

export interface UpdateItemInput {
  title?: string;
  body?: string | null;
  link?: string | null;
  kind?: ItemKind;
  spaceId?: string | null;
  done?: boolean;
  priority?: boolean;
  position?: number;
  dueDate?: string | null;
  dueTime?: string | null;
  recurrence?: Recurrence | null;
}

/** Matches items that contain the text in their title or body. */
export function containsText(text: string): WhereOptions {
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  return {
    [Op.or]: [
      { title: { [Op.iLike]: pattern } },
      { body: { [Op.iLike]: pattern } },
    ],
  };
}

export async function loadOwnedSpace(userId: string, spaceId: string) {
  return Space.findOne({ where: { id: spaceId, ownerId: userId } });
}

export async function loadOwnedItem(userId: string, itemId: string) {
  return Item.findOne({ where: { id: itemId, ownerId: userId } });
}

async function nextPosition(
  ownerId: string,
  spaceId: string | null,
  kind: ItemKind,
) {
  return Item.count({ where: { ownerId, spaceId, kind } });
}

export async function createItem(
  userId: string,
  input: CreateItemInput & { priority?: boolean },
) {
  const { title, body, kind } = input;
  const dueDate = input.dueDate ?? null;
  const dueTime = dueDate ? (input.dueTime ?? null) : null;
  // A repeat rule only makes sense for a task with a due date
  const recurrence =
    dueDate && kind === "task" ? (input.recurrence ?? null) : null;

  let spaceId: string | null = null;
  if (kind !== "inbox") {
    if (!input.spaceId) throw new ServiceError(400, "spaceMissing");
    const space = await loadOwnedSpace(userId, input.spaceId);
    if (!space) throw new ServiceError(404, "spaceNotFound");
    spaceId = space.id;
  }

  return Item.create({
    id: uuidv4(),
    ownerId: userId,
    spaceId,
    kind,
    title,
    body: body ?? null,
    link: input.link ?? null,
    dueDate,
    dueTime,
    recurrence,
    priority: input.priority ?? false,
    position: await nextPosition(userId, spaceId, kind),
  });
}

/**
 * Updates an item. Ticking off a recurring task also creates the next one
 * (returned as `next`); the finished task keeps no rule, so unticking and
 * ticking it again does not create a second copy.
 */
export async function updateItem(
  userId: string,
  itemId: string,
  input: UpdateItemInput,
): Promise<{ item: Item; next: Item | null }> {
  const item = await loadOwnedItem(userId, itemId);
  if (!item) throw new ServiceError(404, "itemNotFound");
  const { title, body, done, priority, position } = input;

  const kind = input.kind ?? item.kind;
  let spaceId = input.spaceId !== undefined ? input.spaceId : item.spaceId;

  if (kind === "inbox") {
    spaceId = null;
  } else {
    if (!spaceId) throw new ServiceError(400, "spaceMissing");
    if (spaceId !== item.spaceId) {
      const space = await loadOwnedSpace(userId, spaceId);
      if (!space) throw new ServiceError(404, "spaceNotFound");
    }
  }

  const moved = kind !== item.kind || spaceId !== item.spaceId;

  const dueDate = input.dueDate !== undefined ? input.dueDate : item.dueDate;
  const dueTime = dueDate
    ? input.dueTime !== undefined
      ? input.dueTime
      : item.dueTime
    : null;
  const recurrence =
    dueDate && kind === "task"
      ? input.recurrence !== undefined
        ? input.recurrence
        : item.recurrence
      : null;
  const completesRecurring =
    done === true && !item.done && recurrence !== null && dueDate !== null;

  const changes = {
    title: title ?? item.title,
    ...(body !== undefined ? { body } : {}),
    ...(input.link !== undefined ? { link: input.link } : {}),
    kind,
    spaceId,
    dueDate,
    dueTime,
    recurrence: completesRecurring ? null : recurrence,
    ...(dueDate !== item.dueDate || dueTime !== item.dueTime
      ? { remindedAt: null }
      : {}),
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
  };

  if (!completesRecurring || !recurrence || !dueDate) {
    return { item: await item.update(changes), next: null };
  }

  const user = await User.findByPk(userId, { attributes: ["timezone"] });
  const today = localDate(user?.timezone || "Europe/Berlin");
  const nextDate = nextDueDate(recurrence, dueDate, today);

  return sequelize.transaction(async (transaction) => {
    const updated = await item.update(changes, { transaction });
    const next = await Item.create(
      {
        id: uuidv4(),
        ownerId: userId,
        spaceId: updated.spaceId,
        kind: "task",
        title: updated.title,
        body: updated.body,
        link: updated.link,
        dueDate: nextDate,
        dueTime: updated.dueTime,
        recurrence,
        priority: updated.priority,
        position: updated.position,
      },
      { transaction },
    );
    return { item: updated, next };
  });
}

export async function deleteItem(userId: string, itemId: string) {
  const item = await loadOwnedItem(userId, itemId);
  if (!item) throw new ServiceError(404, "itemNotFound");
  await item.destroy();
  return item;
}
