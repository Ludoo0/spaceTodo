import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import { Item, type ItemKind, Space } from "@/config/db.ts";
import type { createItemSchema } from "@/validation/schemas.ts";

// Item logic shared by the REST routes and the MCP server, so both paths
// apply the same rules (ownership, inbox has no space, due time needs a date).

/** An expected failure with an HTTP status and a user-facing message. */
export class ServiceError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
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

  let spaceId: string | null = null;
  if (kind !== "inbox") {
    if (!input.spaceId) throw new ServiceError(400, "Space fehlt");
    const space = await loadOwnedSpace(userId, input.spaceId);
    if (!space) throw new ServiceError(404, "Space nicht gefunden");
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
    priority: input.priority ?? false,
    position: await nextPosition(userId, spaceId, kind),
  });
}

export async function updateItem(
  userId: string,
  itemId: string,
  input: UpdateItemInput,
) {
  const item = await loadOwnedItem(userId, itemId);
  if (!item) throw new ServiceError(404, "Eintrag nicht gefunden");
  const { title, body, done, priority, position } = input;

  const kind = input.kind ?? item.kind;
  let spaceId = input.spaceId !== undefined ? input.spaceId : item.spaceId;

  if (kind === "inbox") {
    spaceId = null;
  } else {
    if (!spaceId) throw new ServiceError(400, "Space fehlt");
    if (spaceId !== item.spaceId) {
      const space = await loadOwnedSpace(userId, spaceId);
      if (!space) throw new ServiceError(404, "Space nicht gefunden");
    }
  }

  const moved = kind !== item.kind || spaceId !== item.spaceId;

  const dueDate = input.dueDate !== undefined ? input.dueDate : item.dueDate;
  const dueTime = dueDate
    ? input.dueTime !== undefined
      ? input.dueTime
      : item.dueTime
    : null;

  return item.update({
    title: title ?? item.title,
    ...(body !== undefined ? { body } : {}),
    ...(input.link !== undefined ? { link: input.link } : {}),
    kind,
    spaceId,
    dueDate,
    dueTime,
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
  });
}

export async function deleteItem(userId: string, itemId: string) {
  const item = await loadOwnedItem(userId, itemId);
  if (!item) throw new ServiceError(404, "Eintrag nicht gefunden");
  await item.destroy();
  return item;
}
