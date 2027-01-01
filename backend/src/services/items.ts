import { Op, type Transaction, type WhereOptions } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import { Item, type ItemKind, Space, sequelize, User } from "@/config/db.ts";
import { type ErrorKey, messages } from "@/i18n.ts";
import type { Access } from "@/services/access.ts";
import {
  localDate,
  nextDueDate,
  type Recurrence,
} from "@/services/recurrence.ts";
import type { createItemSchema } from "@/validation/schemas.ts";

// Item logic shared by the REST routes and the MCP server, so both paths
// apply the same rules (ownership, inbox has no space, due time needs a date).
// `access` says whose data it is and what the caller may see and change.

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

/** Loads an item the caller may see; everything else counts as missing. */
export async function loadItem(
  access: Access,
  itemId: string,
  transaction?: Transaction,
) {
  return Item.findOne({
    where: access.itemWhere({ id: itemId }),
    // Nobody may move the item between the check and the change
    ...(transaction ? { transaction, lock: transaction.LOCK.UPDATE } : {}),
  });
}

/** Checks that the caller may put items into this space (null = inbox). */
async function checkTarget(
  access: Access,
  spaceId: string | null,
  transaction?: Transaction,
) {
  if (spaceId !== null) {
    const space = await Space.findOne({
      where: access.spaceWhere({ id: spaceId }),
      transaction,
    });
    if (!space) throw new ServiceError(404, "spaceNotFound");
  }
  access.assertWrite(spaceId);
}

async function nextPosition(
  ownerId: string,
  spaceId: string | null,
  kind: ItemKind,
  transaction?: Transaction,
) {
  return Item.count({ where: { ownerId, spaceId, kind }, transaction });
}

export async function createItem(
  access: Access,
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
    spaceId = input.spaceId;
  }

  return sequelize.transaction(async (transaction) => {
    await checkTarget(await access.locked(transaction), spaceId, transaction);
    return Item.create(
      {
        id: uuidv4(),
        ownerId: access.userId,
        spaceId,
        kind,
        title,
        body: body ?? null,
        link: input.link ?? null,
        dueDate,
        dueTime,
        recurrence,
        priority: input.priority ?? false,
        position: await nextPosition(access.userId, spaceId, kind, transaction),
      },
      { transaction },
    );
  });
}

/**
 * Updates an item. Ticking off a recurring task also creates the next one
 * (returned as `next`); the finished task keeps no rule, so unticking and
 * ticking it again does not create a second copy.
 *
 * Moving needs write access to both places. The next occurrence is created
 * where the finished task ends up, so it is covered by the same check.
 */
export async function updateItem(
  access: Access,
  itemId: string,
  input: UpdateItemInput,
): Promise<{ item: Item; next: Item | null }> {
  return sequelize.transaction(async (transaction) =>
    applyUpdate(await access.locked(transaction), itemId, input, transaction),
  );
}

async function applyUpdate(
  access: Access,
  itemId: string,
  input: UpdateItemInput,
  transaction: Transaction,
): Promise<{ item: Item; next: Item | null }> {
  const { userId } = access;
  const item = await loadItem(access, itemId, transaction);
  if (!item) throw new ServiceError(404, "itemNotFound");
  access.assertWrite(item.spaceId);
  const { title, body, done, priority, position } = input;

  const kind = input.kind ?? item.kind;
  let spaceId = input.spaceId !== undefined ? input.spaceId : item.spaceId;

  if (kind === "inbox") {
    spaceId = null;
  } else if (!spaceId) {
    throw new ServiceError(400, "spaceMissing");
  }
  if (spaceId !== item.spaceId) {
    await checkTarget(access, spaceId, transaction);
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
        ? { position: await nextPosition(userId, spaceId, kind, transaction) }
        : {}),
    updatedAt: new Date(),
  };

  const updated = await item.update(changes, { transaction });
  if (!completesRecurring || !recurrence || !dueDate) {
    return { item: updated, next: null };
  }

  const user = await User.findByPk(userId, {
    attributes: ["timezone"],
    transaction,
  });
  const today = localDate(user?.timezone || "Europe/Berlin");
  const nextDate = nextDueDate(recurrence, dueDate, today);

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
}

/** `check` can refuse the item after it was loaded, by throwing. */
export async function deleteItem(
  access: Access,
  itemId: string,
  check?: (item: Item) => void,
) {
  return sequelize.transaction(async (transaction) => {
    const current = await access.locked(transaction);
    const item = await loadItem(current, itemId, transaction);
    if (!item) throw new ServiceError(404, "itemNotFound");
    current.assertWrite(item.spaceId);
    check?.(item);
    await item.destroy({ transaction });
    return item;
  });
}
