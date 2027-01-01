import { QueryTypes } from "sequelize";
import {
  Item,
  McpClientAccess,
  McpConnection,
  sequelize,
} from "@/config/db.ts";

interface LegacyTodo {
  id: string;
  title: string;
  done: boolean;
  priority: boolean;
  position: number;
  spaceId: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface LegacyNote {
  id: string;
  content: string;
  spaceId: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

async function tableExists(name: string): Promise<boolean> {
  const [row] = await sequelize.query<{ exists: boolean }>(
    "SELECT to_regclass(:name) IS NOT NULL AS exists",
    { replacements: { name: `"${name}"` }, type: QueryTypes.SELECT },
  );
  return row?.exists ?? false;
}

/** Splits a sticky note into a title (first non-empty line) and a body (the rest). */
export function splitNoteContent(content: string): {
  title: string;
  body: string | null;
} {
  const lines = content.split("\n");
  const firstIndex = lines.findIndex((line) => line.trim() !== "");
  if (firstIndex === -1) return { title: "", body: null };
  const title = (lines[firstIndex] ?? "").trim();
  const body = lines
    .slice(firstIndex + 1)
    .join("\n")
    .trim();
  return { title, body: body || null };
}

/**
 * One-time migration from the old "Todo" and "Note" tables to "Item".
 * Runs on startup; does nothing once the old tables are gone.
 * Everything happens in one transaction, so a failure leaves the old data untouched.
 */
export async function migrateLegacyTables(): Promise<void> {
  const hasTodo = await tableExists("Todo");
  const hasNote = await tableExists("Note");
  if (!hasTodo && !hasNote) return;

  await sequelize.transaction(async (transaction) => {
    let todoCount = 0;
    let noteCount = 0;

    if (hasTodo) {
      const todos = await sequelize.query<LegacyTodo>(
        `SELECT t.*, s."ownerId" FROM "Todo" t JOIN "Space" s ON s.id = t."spaceId"`,
        { type: QueryTypes.SELECT, transaction },
      );
      await Item.bulkCreate(
        todos.map((t) => ({
          id: t.id,
          ownerId: t.ownerId,
          spaceId: t.spaceId,
          kind: "task",
          title: t.title,
          done: t.done,
          priority: t.priority,
          position: t.position,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          completedAt: t.done ? t.updatedAt : null,
        })),
        { transaction, ignoreDuplicates: true },
      );
      todoCount = todos.length;
    }

    if (hasNote) {
      const notes = await sequelize.query<LegacyNote>(
        `SELECT n.*, s."ownerId" FROM "Note" n JOIN "Space" s ON s.id = n."spaceId" ORDER BY n."createdAt" ASC`,
        { type: QueryTypes.SELECT, transaction },
      );
      const positions = new Map<string, number>();
      const items = [];
      for (const n of notes) {
        const { title, body } = splitNoteContent(n.content ?? "");
        if (!title) continue; // empty sticky notes are dropped
        const position = positions.get(n.spaceId) ?? 0;
        positions.set(n.spaceId, position + 1);
        items.push({
          id: n.id,
          ownerId: n.ownerId,
          spaceId: n.spaceId,
          kind: "note",
          title,
          body,
          position,
          createdAt: n.createdAt,
          updatedAt: n.updatedAt,
        });
      }
      await Item.bulkCreate(items, { transaction, ignoreDuplicates: true });
      noteCount = items.length;
    }

    if (hasNote) await sequelize.query(`DROP TABLE "Note"`, { transaction });
    if (hasTodo) await sequelize.query(`DROP TABLE "Todo"`, { transaction });

    console.log(
      `Migration: moved ${todoCount} todos and ${noteCount} notes to "Item" and removed the old tables`,
    );
  });
}

/**
 * Removes the duplicate unique constraints ("User_oidcSub_key1", "…_key2", …)
 * that earlier versions added on every start. Runs after the sync, so the
 * original "…_key" exists and the columns stay unique all the time.
 */
export async function dropDuplicateUniqueKeys(): Promise<void> {
  const duplicates = await sequelize.query<{ table: string; name: string }>(
    `SELECT t.relname AS "table", c.conname AS name
       FROM pg_constraint c
       JOIN pg_class t ON t.oid = c.conrelid
      WHERE c.contype = 'u'
        AND c.connamespace = current_schema()::regnamespace
        AND c.conname ~ '^(User_oidcSub|PushSubscription_endpoint)_key[0-9]+$'`,
    { type: QueryTypes.SELECT },
  );
  for (const { table, name } of duplicates) {
    await sequelize.query(`ALTER TABLE "${table}" DROP CONSTRAINT "${name}"`);
  }
  if (duplicates.length > 0) {
    console.log(`Removed ${duplicates.length} duplicate unique constraints`);
  }
}

/**
 * Gives connections made by a version without access rights an entry. They
 * keep access to everything, unless there already are rights for the same client: after a
 * rollback to an older version and a new update, those still apply.
 * Runs before the server accepts requests.
 */
export async function migrateConnectionAccess(): Promise<void> {
  const count = await sequelize.transaction(async (transaction) => {
    const connections = await McpConnection.findAll({
      where: { accessId: null },
      transaction,
    });
    for (const connection of connections) {
      const { userId, clientHash, clientName, scope } = connection;
      const [access] = await McpClientAccess.findOrCreate({
        where: { userId, clientHash },
        defaults: { userId, clientHash, clientName, scope, mode: "all" },
        transaction,
      });
      await connection.update({ accessId: access.id }, { transaction });
    }
    return connections.length;
  });
  if (count > 0) {
    console.log(`Migration: added access rights to ${count} MCP connections`);
  }
}
