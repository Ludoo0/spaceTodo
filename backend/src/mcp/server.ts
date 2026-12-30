import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { Op, type WhereOptions } from "sequelize";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { Item, type McpScope, Space, sequelize, User } from "@/config/db.ts";
import {
  containsText,
  createItem,
  deleteItem,
  loadOwnedItem,
  ServiceError,
  updateItem,
} from "@/services/items.ts";
import { addDays, localDate } from "@/services/recurrence.ts";
import { linkSchema, recurrenceSchema } from "@/validation/schemas.ts";
import { version } from "../../package.json";

export { addDays, localDate };

const INSTRUCTIONS = `SpaceTodo is the user's personal task and notes app.

Data model:
- Spaces are areas of life or projects (e.g. "Work", "Family"). Each item belongs to one space, except inbox items.
- Every entry is an item with a kind:
  - "inbox": quickly captured, not sorted yet, has no space. Sort it by changing kind and space with update_item, or delete it.
  - "task": a concrete to-do. Mark it done with update_item(done: true) instead of deleting it.
  - "someday": maybe later, not planned.
  - "note": a sticky note with information, not something to tick off.
- starred (shown as ⭐ in the app) means "important / this week". The app's home page shows all open starred tasks and tasks due today or earlier.
- link is an optional URL shown as a clickable link in the app, e.g. an Obsidian note (obsidian://open?vault=...&file=...) or a web page.
- dueDate is "YYYY-MM-DD", dueTime "HH:MM" in the user's time zone (dueTime needs a dueDate). Tasks with a due time trigger a push reminder.
- recurrence ("daily", "weekdays", "weekly", "monthly", or a custom interval "<1-999>-<days|weeks|months|years>", e.g. "3-months" for every 3 months) makes a task with a dueDate repeat: ticking it off (done: true) creates the next task with the next due date and the same time. null stops it repeating.

Start with "overview" to get today's date, the inbox and what is due. Spaces can be passed by id or by exact name.`;

const DAY_MS = 24 * 60 * 60 * 1000;
const BODY_PREVIEW = 300;

const dateSchema = z.iso.date();
const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format HH:MM");
const kindSchema = z.enum(["inbox", "task", "someday", "note"]);

// ---------- helpers ----------

/** An expected failure that the assistant can react to. */
class ToolError extends Error {}

function ok(data: unknown): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function fail(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Runs a tool body and turns expected errors into tool errors. */
async function run(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ServiceError || err instanceof ToolError) {
      return fail(err.message);
    }
    console.error("MCP tool failed:", err);
    return fail("Internal error in the SpaceTodo server.");
  }
}

type SpaceInfo = Pick<Space, "id" | "name">;

function formatItem(item: Item, full = false) {
  const space = item.space as SpaceInfo | undefined;
  const body =
    item.body && !full && item.body.length > BODY_PREVIEW
      ? `${item.body.slice(0, BODY_PREVIEW)}…`
      : item.body;
  return {
    id: item.id,
    title: item.title,
    kind: item.kind,
    space: space ? space.name : null,
    spaceId: item.spaceId,
    done: item.done,
    starred: item.priority,
    dueDate: item.dueDate,
    dueTime: item.dueTime,
    ...(item.recurrence ? { recurrence: item.recurrence } : {}),
    ...(body ? { body } : {}),
    ...(item.link ? { link: item.link } : {}),
    createdAt: item.createdAt,
    ...(full ? { updatedAt: item.updatedAt } : {}),
    ...(item.completedAt ? { completedAt: item.completedAt } : {}),
  };
}

const withSpace = [{ association: "space", attributes: ["id", "name"] }];

/** Resolves a space by id or (case-insensitive) exact name. */
async function resolveSpace(userId: string, ref: string): Promise<Space> {
  const spaces = await Space.findAll({ where: { ownerId: userId } });
  const byId = spaces.find((s) => s.id === ref);
  if (byId) return byId;
  const wanted = ref.trim().toLocaleLowerCase("de-DE");
  const byName = spaces.filter(
    (s) => s.name.trim().toLocaleLowerCase("de-DE") === wanted,
  );
  if (byName.length === 1 && byName[0]) return byName[0];
  const names = spaces.map((s) => `"${s.name}"`).join(", ") || "none";
  if (byName.length > 1) {
    throw new ToolError(
      `Several spaces are called "${ref}". Please pass the id (list_spaces).`,
    );
  }
  throw new ToolError(`Space "${ref}" not found. Existing spaces: ${names}`);
}

async function userTimeZone(userId: string): Promise<string> {
  const user = await User.findByPk(userId, { attributes: ["timezone"] });
  return user?.timezone || "Europe/Berlin";
}

// ---------- server ----------

/** Creates an MCP server bound to one authenticated user (one per request). */
export function createMcpServer(auth: {
  userId: string;
  scope: McpScope;
}): McpServer {
  const { userId } = auth;
  const canWrite = auth.scope === "write";

  const server = new McpServer(
    { name: "spacetodo", version },
    {
      instructions: canWrite
        ? INSTRUCTIONS
        : `${INSTRUCTIONS}\n\nThis connection is read-only: changing data is not possible.`,
    },
  );

  // ----- read tools -----

  server.registerTool(
    "overview",
    {
      title: "Overview",
      description:
        "Today's date and weekday in the user's time zone, the unsorted inbox, overdue tasks, tasks due in the next 7 days, open starred tasks and open tasks untouched for over 30 days. Good first call.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const timeZone = await userTimeZone(userId);
        const today = localDate(timeZone);
        const inWeek = addDays(today, 7);
        const staleBefore = new Date(Date.now() - 30 * DAY_MS);

        const [inbox, tasks] = await Promise.all([
          Item.findAll({
            where: { ownerId: userId, kind: "inbox" },
            order: [["createdAt", "ASC"]],
          }),
          Item.findAll({
            where: { ownerId: userId, kind: "task", done: false },
            include: withSpace,
            order: [
              [sequelize.literal('"Item"."dueDate" IS NULL'), "ASC"],
              ["dueDate", "ASC"],
              ["dueTime", "ASC"],
              ["position", "ASC"],
            ],
          }),
        ]);

        const overdue = tasks.filter((t) => t.dueDate && t.dueDate < today);
        const dueToday = tasks.filter((t) => t.dueDate === today);
        const dueSoon = tasks.filter(
          (t) => t.dueDate && t.dueDate > today && t.dueDate <= inWeek,
        );
        const starred = tasks.filter((t) => t.priority);
        const stale = tasks.filter(
          (t) => !t.dueDate && !t.priority && t.updatedAt < staleBefore,
        );

        return ok({
          today,
          weekday: new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            timeZone,
          }).format(new Date()),
          timeZone,
          openTasks: tasks.length,
          inbox: inbox.map((i) => formatItem(i)),
          overdue: overdue.map((i) => formatItem(i)),
          dueToday: dueToday.map((i) => formatItem(i)),
          dueNext7Days: dueSoon.map((i) => formatItem(i)),
          starred: starred.map((i) => formatItem(i)),
          staleOver30Days: stale.map((i) => formatItem(i)),
        });
      }),
  );

  server.registerTool(
    "list_spaces",
    {
      title: "List spaces",
      description:
        "All spaces of the user with the number of open tasks, starred open tasks, someday items and notes.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const spaces = await Space.findAll({
          where: { ownerId: userId },
          order: [["position", "ASC"]],
        });
        const items = await Item.findAll({
          where: { ownerId: userId, spaceId: { [Op.ne]: null } },
          attributes: ["spaceId", "kind", "done", "priority"],
        });
        return ok(
          spaces.map((space) => {
            const own = items.filter((i) => i.spaceId === space.id);
            const open = own.filter((i) => i.kind === "task" && !i.done);
            return {
              id: space.id,
              name: space.name,
              icon: space.icon,
              color: space.color,
              openTasks: open.length,
              starredOpenTasks: open.filter((i) => i.priority).length,
              doneTasks: own.filter((i) => i.kind === "task" && i.done).length,
              someday: own.filter((i) => i.kind === "someday").length,
              notes: own.filter((i) => i.kind === "note").length,
            };
          }),
        );
      }),
  );

  server.registerTool(
    "list_items",
    {
      title: "Search items",
      description:
        "List or search items. Without filters it returns open tasks of all spaces. Long bodies are shortened; use get_item for the full text.",
      inputSchema: {
        kind: kindSchema
          .optional()
          .describe('Only this kind. Default: "task" (unless search is set).'),
        space: z.string().optional().describe("Space id or exact space name"),
        status: z
          .enum(["open", "done", "all"])
          .optional()
          .describe('"open" (default), "done" or "all". Applies to tasks.'),
        starred: z
          .boolean()
          .optional()
          .describe("Only starred (true) or unstarred (false)"),
        dueFrom: dateSchema.optional().describe("Due on or after this date"),
        dueTo: dateSchema.optional().describe("Due on or before this date"),
        search: z
          .string()
          .min(1)
          .max(200)
          .optional()
          .describe(
            "Case-insensitive text search in title and body, across all kinds",
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(200)
          .optional()
          .describe("Default 50"),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      run(async () => {
        const where: Record<string | symbol, unknown> = { ownerId: userId };
        const kind = args.kind ?? (args.search ? undefined : "task");
        if (kind) where.kind = kind;
        if (args.space)
          where.spaceId = (await resolveSpace(userId, args.space)).id;
        const status = args.status ?? "open";
        if (status !== "all") where.done = status === "done";
        if (args.starred !== undefined) where.priority = args.starred;
        if (args.dueFrom || args.dueTo) {
          where.dueDate = {
            ...(args.dueFrom ? { [Op.gte]: args.dueFrom } : {}),
            ...(args.dueTo ? { [Op.lte]: args.dueTo } : {}),
          };
        }
        if (args.search) {
          Object.assign(where, containsText(args.search));
        }

        const limit = args.limit ?? 50;
        const { rows, count } = await Item.findAndCountAll({
          where: where as WhereOptions,
          include: withSpace,
          order: [
            ["done", "ASC"],
            [sequelize.literal('"Item"."dueDate" IS NULL'), "ASC"],
            ["dueDate", "ASC"],
            ["position", "ASC"],
            ["createdAt", "ASC"],
          ],
          limit,
        });
        return ok({
          total: count,
          ...(count > rows.length
            ? {
                note: `Showing ${rows.length} of ${count}. Narrow the filters or raise limit.`,
              }
            : {}),
          items: rows.map((i) => formatItem(i)),
        });
      }),
  );

  server.registerTool(
    "get_item",
    {
      title: "Read item",
      description: "One item with its full body text.",
      inputSchema: { id: z.string().describe("Item id") },
      annotations: { readOnlyHint: true },
    },
    ({ id }) =>
      run(async () => {
        const item = await Item.findOne({
          where: { id, ownerId: userId },
          include: withSpace,
        });
        if (!item) return fail("Item not found");
        return ok(formatItem(item, true));
      }),
  );

  if (!canWrite) return server;

  // ----- write tools -----

  async function reload(id: string) {
    const item = await Item.findOne({ where: { id }, include: withSpace });
    return item ? formatItem(item, true) : null;
  }

  server.registerTool(
    "create_item",
    {
      title: "Create item",
      description:
        'Create an item. With a space it defaults to kind "task", without a space it goes to the inbox.',
      inputSchema: {
        title: z.string().trim().min(1).max(2000),
        body: z
          .string()
          .max(20000)
          .optional()
          .describe("Longer text / details"),
        link: linkSchema
          .optional()
          .describe(
            "http(s) or obsidian:// URL, e.g. the related Obsidian note",
          ),
        kind: kindSchema.optional(),
        space: z.string().optional().describe("Space id or exact space name"),
        starred: z.boolean().optional(),
        dueDate: dateSchema.optional().describe("YYYY-MM-DD"),
        dueTime: timeSchema.optional().describe("HH:MM, needs dueDate"),
        recurrence: recurrenceSchema
          .optional()
          .describe(
            'Repeat a task, e.g. "weekly" or "3-months": needs dueDate',
          ),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    (args) =>
      run(async () => {
        const kind = args.kind ?? (args.space ? "task" : "inbox");
        if (kind !== "inbox" && !args.space) {
          return fail(`kind "${kind}" needs a space.`);
        }
        if (args.dueTime && !args.dueDate)
          return fail("dueTime needs a dueDate.");
        if (args.recurrence && (!args.dueDate || kind !== "task"))
          return fail("recurrence only works for tasks with a dueDate.");
        const spaceId =
          kind !== "inbox" && args.space
            ? (await resolveSpace(userId, args.space)).id
            : null;
        const item = await createItem(userId, {
          title: args.title,
          body: args.body ?? null,
          link: args.link ?? null,
          kind,
          spaceId,
          dueDate: args.dueDate ?? null,
          dueTime: args.dueTime ?? null,
          recurrence: args.recurrence ?? null,
          priority: args.starred ?? false,
        });
        return ok(await reload(item.id));
      }),
  );

  server.registerTool(
    "update_item",
    {
      title: "Update item",
      description:
        "Change an item: tick it off (done; for a recurring task this also creates the next one), star it, rename it, move it to another space or kind (e.g. sort an inbox item), set or clear the due date. Fields that are left out stay unchanged; null clears body, link, dueDate and dueTime.",
      inputSchema: {
        id: z.string().describe("Item id"),
        title: z.string().trim().min(1).max(2000).optional(),
        body: z.string().max(20000).nullable().optional(),
        link: linkSchema
          .nullable()
          .optional()
          .describe("http(s) or obsidian:// URL; null removes it"),
        kind: kindSchema.optional(),
        space: z.string().optional().describe("Space id or exact space name"),
        done: z.boolean().optional(),
        starred: z.boolean().optional(),
        dueDate: dateSchema.nullable().optional(),
        dueTime: timeSchema.nullable().optional(),
        recurrence: recurrenceSchema
          .nullable()
          .optional()
          .describe(
            'Repeat rule, e.g. "weekly" or "3-months"; null stops repeating',
          ),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    (args) =>
      run(async () => {
        const { id, space, starred, ...rest } = args;
        const changes = Object.fromEntries(
          Object.entries({ ...rest, priority: starred }).filter(
            ([, value]) => value !== undefined,
          ),
        );
        if (Object.keys(changes).length === 0 && space === undefined) {
          return fail("No change given.");
        }
        const spaceId =
          space !== undefined
            ? (await resolveSpace(userId, space)).id
            : undefined;
        const { next } = await updateItem(userId, id, {
          ...changes,
          ...(spaceId ? { spaceId } : {}),
        });
        const item = await reload(id);
        return ok(
          next ? { ...item, nextOccurrence: await reload(next.id) } : item,
        );
      }),
  );

  server.registerTool(
    "delete_item",
    {
      title: "Delete item",
      description:
        "Permanently delete an inbox item or a note (e.g. after sorting the inbox). Tasks and someday items cannot be deleted here: mark tasks done instead, the user deletes them in the app.",
      inputSchema: { id: z.string().describe("Item id") },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
      },
    },
    ({ id }) =>
      run(async () => {
        const item = await loadOwnedItem(userId, id);
        if (!item) return fail("Item not found");
        if (item.kind !== "inbox" && item.kind !== "note") {
          return fail(
            `Items of kind "${item.kind}" are not deleted. Tick tasks off with update_item(done: true) instead.`,
          );
        }
        await deleteItem(userId, id);
        return ok({ deleted: id, title: item.title });
      }),
  );

  server.registerTool(
    "create_space",
    {
      title: "Create space",
      description: "Create a new space (area of life or project).",
      inputSchema: {
        name: z.string().trim().min(1).max(100),
        color: z
          .string()
          .regex(/^#[0-9A-F]{6}$/i)
          .optional()
          .describe('Hex colour, e.g. "#3E7C6B"'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    ({ name, color }) =>
      run(async () => {
        const spaces = await Space.findAll({ where: { ownerId: userId } });
        if (
          spaces.some(
            (s) =>
              s.name.toLocaleLowerCase("de-DE") ===
              name.toLocaleLowerCase("de-DE"),
          )
        ) {
          return fail(`There is already a space called "${name}".`);
        }
        const space = await Space.create({
          id: uuidv4(),
          name,
          color: color ?? "#3E7C6B",
          icon: "folder",
          position: spaces.length,
          ownerId: userId,
        });
        return ok({ id: space.id, name: space.name, color: space.color });
      }),
  );

  return server;
}
