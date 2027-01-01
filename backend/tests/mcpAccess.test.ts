import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import type { Server } from "node:http";
import {
  Item,
  McpClientAccess,
  McpConnection,
  McpSpaceAccess,
  Space,
  sequelize,
  type User,
} from "@/config/db.ts";
import { migrateConnectionAccess } from "@/config/migrate.ts";
import {
  ALL,
  Api,
  createItem,
  createSpace,
  createUser,
  selected,
  startApp,
} from "./helpers.ts";

let server: Server;
let api: Api;

// Every test gets its own user with three spaces and the inbox. The words
// "secret" and "geheim" only occur in what the client must not learn.
let user: User;
let open: Space;
let readOnly: Space;
let locked: Space;
let openTask: Item;
let readOnlyTask: Item;
let lockedTask: Item;
let inboxItem: Item;
/** Write access to `open`, read access to `readOnly`, nothing else */
let token: string;
let connectionId: string;

const today = new Date().toISOString().slice(0, 10);
const old = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

beforeAll(async () => {
  const app = await startApp();
  server = app.server;
  api = new Api(app.url);
});

afterAll(() => {
  server.close();
});

beforeEach(async () => {
  user = await createUser();
  open = await createSpace(user, "Open");
  readOnly = await createSpace(user, "Reading");
  locked = await createSpace(user, "Secret space");
  openTask = await createItem(user, open, "Open task", { dueDate: today });
  readOnlyTask = await createItem(user, readOnly, "Reading task");
  lockedTask = await createItem(user, locked, "Secret task", {
    dueDate: today,
    priority: true,
    body: "geheim",
  });
  inboxItem = await createItem(user, null, "Secret inbox item");
  const connection = await api.connect(
    user,
    selected([
      [open, "write"],
      [readOnly, "read"],
    ]),
  );
  token = connection.access_token;
  connectionId = connection.connectionId;
});

function expectNoLeak(text: string) {
  expect(text).not.toMatch(/secret|geheim/i);
  expect(text).not.toContain(locked.id);
  expect(text).not.toContain(lockedTask.id);
  expect(text).not.toContain(inboxItem.id);
}

/** The same answer as for something that does not exist. */
async function expectLikeMissing(
  tool: string,
  locked_: Record<string, unknown>,
  missing: Record<string, unknown>,
) {
  const actual = await api.tool(token, tool, locked_);
  const reference = await api.tool(token, tool, missing);
  expect(actual.isError).toBe(true);
  expect(reference.isError).toBe(true);
  const normalized = (text: string, args: Record<string, unknown>) =>
    Object.values(args).reduce<string>(
      (t, value) => t.replaceAll(String(value), "X"),
      text,
    );
  expect(normalized(actual.text, locked_)).toBe(
    normalized(reference.text, missing),
  );
}

describe("read tools", () => {
  test("overview shows and counts only readable items", async () => {
    await createItem(user, locked, "Secret old", { updatedAt: old });
    await createItem(user, locked, "Secret overdue", { dueDate: "2020-01-01" });
    const { data, text } = await api.tool(token, "overview");
    expectNoLeak(text);
    expect(data.openTasks).toBe(2);
    expect(data.inbox).toEqual([]);
    expect(data.overdue).toEqual([]);
    expect(data.starred).toEqual([]);
    expect(data.staleOver30Days).toEqual([]);
    expect(data.dueToday.map((i: { id: string }) => i.id)).toEqual([
      openTask.id,
    ]);
  });

  test("list_spaces lists only readable spaces with their access", async () => {
    const { data, text } = await api.tool(token, "list_spaces");
    expectNoLeak(text);
    expect(
      data.map((s: { name: string; access: string }) => [s.name, s.access]),
    ).toEqual([
      ["Open", "write"],
      ["Reading", "read"],
    ]);
  });

  test("list_items leaves out the rest, also in total", async () => {
    for (const args of [
      {},
      { status: "all" },
      { kind: "inbox" },
      { starred: true },
      { dueTo: today },
      { limit: 1 },
    ]) {
      const { data, text } = await api.tool(token, "list_items", args);
      expectNoLeak(text);
      expect(data.total).toBeLessThanOrEqual(2);
    }
    expect((await api.tool(token, "list_items")).data.total).toBe(2);
  });

  test("search does not widen the access", async () => {
    for (const search of ["secret", "geheim", "%", "task"]) {
      const { data, text } = await api.tool(token, "list_items", { search });
      expectNoLeak(text);
      expect(data.total).toBe(search === "task" ? 2 : 0);
    }
  });

  test("list_items and a locked space", async () => {
    await expectLikeMissing(
      "list_items",
      { space: locked.id },
      { space: "nope" },
    );
    const byName = await api.tool(token, "list_items", { space: locked.name });
    expect(byName.text).toBe(
      'Space "Secret space" not found. Existing spaces: "Open", "Reading"',
    );
  });

  test("a locked space with the same name stays unnoticed", async () => {
    await createSpace(user, "Open");
    const { isError } = await api.tool(token, "list_items", { space: "Open" });
    expect(isError).toBe(false);
  });

  test("get_item", async () => {
    await expectLikeMissing("get_item", { id: lockedTask.id }, { id: "nope" });
    await expectLikeMissing("get_item", { id: inboxItem.id }, { id: "nope" });
    const { data } = await api.tool(token, "get_item", { id: readOnlyTask.id });
    expect(data.title).toBe("Reading task");
  });

  test("no right at all shows nothing", async () => {
    const { access_token } = await api.connect(user, selected([]));
    expect((await api.tool(access_token, "list_spaces")).data).toEqual([]);
    expect(
      (await api.tool(access_token, "list_items", { status: "all" })).data
        .total,
    ).toBe(0);
    expect((await api.tool(access_token, "overview")).data.openTasks).toBe(0);
  });
});

describe("write tools", () => {
  test("create_item", async () => {
    const title = "New";
    const created = await api.tool(token, "create_item", {
      title,
      space: "Open",
    });
    expect(created.data.space).toBe("Open");
    await expectLikeMissing(
      "create_item",
      { title, space: locked.id },
      { title, space: "nope" },
    );
    const noWrite = await api.tool(token, "create_item", {
      title,
      space: readOnly.id,
    });
    expect(noWrite.text).toContain("may only read this space");
    const inbox = await api.tool(token, "create_item", { title });
    expect(inbox.text).toContain("not allowed to change the inbox");
    expect(await Item.count({ where: { ownerId: user.id, title } })).toBe(1);
  });

  test("update_item on locked and read-only items", async () => {
    for (const id of [lockedTask.id, inboxItem.id]) {
      for (const change of [
        { title: "x" },
        { done: true },
        { space: open.id, kind: "task" },
      ]) {
        await expectLikeMissing(
          "update_item",
          { id, ...change },
          { id: "nope", ...change },
        );
      }
    }
    const { text, isError } = await api.tool(token, "update_item", {
      id: readOnlyTask.id,
      done: true,
    });
    expect(isError).toBe(true);
    expect(text).toContain("may only read this space");
    await readOnlyTask.reload();
    await lockedTask.reload();
    await inboxItem.reload();
    expect(readOnlyTask.done).toBe(false);
    expect(lockedTask.title).toBe("Secret task");
    expect(inboxItem.kind).toBe("inbox");
  });

  test("moving needs write access to source and target", async () => {
    const move = (id: string, args: Record<string, unknown>) =>
      api.tool(token, "update_item", { id, ...args });

    await expectLikeMissing(
      "update_item",
      { id: openTask.id, space: locked.id },
      { id: openTask.id, space: "nope" },
    );
    expect((await move(openTask.id, { space: readOnly.id })).text).toContain(
      "may only read this space",
    );
    expect((await move(openTask.id, { kind: "inbox" })).text).toContain(
      "not allowed to change the inbox",
    );
    expect((await move(readOnlyTask.id, { space: open.id })).text).toContain(
      "may only read this space",
    );
    await openTask.reload();
    await readOnlyTask.reload();
    expect(openTask.spaceId).toBe(open.id);
    expect(readOnlyTask.spaceId).toBe(readOnly.id);
  });

  test("sorting the inbox needs the inbox and the target", async () => {
    const readInbox = await api.connect(
      user,
      selected([[open, "write"]], "read"),
    );
    const sort = (accessToken: string) =>
      api.tool(accessToken, "update_item", {
        id: inboxItem.id,
        kind: "task",
        space: "Open",
      });
    expect((await sort(readInbox.access_token)).text).toContain(
      "not allowed to change the inbox",
    );
    const writeInbox = await api.connect(
      user,
      selected([[open, "write"]], "write"),
    );
    expect((await sort(writeInbox.access_token)).data.space).toBe("Open");
  });

  test("the next occurrence stays in the permitted space", async () => {
    const recurring = { dueDate: today, recurrence: "daily" };
    const mine = await createItem(user, open, "Repeat", recurring);
    const done = { done: true };
    const result = await api.tool(token, "update_item", {
      id: mine.id,
      ...done,
    });
    expect(result.data.nextOccurrence.spaceId).toBe(open.id);

    const second = await createItem(user, open, "Repeat 2", recurring);
    for (const space of [readOnly.id, locked.id]) {
      const { isError } = await api.tool(token, "update_item", {
        id: second.id,
        space,
        ...done,
      });
      expect(isError).toBe(true);
    }
    const other = await createItem(user, readOnly, "Repeat 3", recurring);
    await api.tool(token, "update_item", { id: other.id, ...done });
    expect(await Item.count({ where: { title: "Repeat 2" } })).toBe(1);
    expect(await Item.count({ where: { title: "Repeat 3" } })).toBe(1);
    await second.reload();
    expect(second.done).toBe(false);
  });

  test("delete_item", async () => {
    const note = (space: Space) =>
      createItem(user, space, "Secret note", { kind: "note" });
    const lockedNote = await note(locked);
    await expectLikeMissing(
      "delete_item",
      { id: lockedNote.id },
      { id: "nope" },
    );
    // A task in a locked space must not be told apart by its kind
    await expectLikeMissing(
      "delete_item",
      { id: lockedTask.id },
      { id: "nope" },
    );
    const readOnlyNote = await note(readOnly);
    expect(
      (await api.tool(token, "delete_item", { id: readOnlyNote.id })).text,
    ).toContain("may only read this space");
    const openNote = await note(open);
    expect(
      (await api.tool(token, "delete_item", { id: openNote.id })).isError,
    ).toBe(false);
    expect(
      (await api.tool(token, "delete_item", { id: openTask.id })).text,
    ).toContain("are not deleted");
    expect(await Item.count({ where: { title: "Secret note" } })).toBe(2);
  });

  test("create_space only with access to all spaces", async () => {
    for (const name of ["Brand new", locked.name]) {
      const { text, isError } = await api.tool(token, "create_space", { name });
      expect(isError).toBe(true);
      expect(text).toContain("needs write access to all spaces");
    }
    const all = await api.connect(user, ALL);
    expect(
      (await api.tool(all.access_token, "create_space", { name: "Brand new" }))
        .isError,
    ).toBe(false);
  });

  test("a read-only sign-in never writes, whatever the switches say", async () => {
    const { access_token, connectionId: id } = await api.connect(
      user,
      selected([[open, "write"]], "write"),
      { scope: "read" },
    );
    for (const [tool, args] of [
      ["create_item", { title: "x", space: open.id }],
      ["create_item", { title: "x" }],
      ["update_item", { id: openTask.id, done: true }],
      ["delete_item", { id: inboxItem.id }],
      ["create_space", { name: "x" }],
    ] as const) {
      const { text, isError } = await api.tool(access_token, tool, args);
      expect(isError).toBe(true);
      expect(text).toContain("This connection is read-only");
    }
    // Still no hint at what is locked
    const hidden = { id: lockedTask.id, done: true };
    expect((await api.tool(access_token, "update_item", hidden)).text).toBe(
      "Item not found",
    );
    await openTask.reload();
    expect(openTask.done).toBe(false);
    const saved = await api.rest(
      user,
      "PUT",
      `/api/connections/${id}/access`,
      selected([[open, "write"]], "write"),
    );
    expect(saved.body.inbox).toEqual({ read: true, write: false });
    expect(saved.body.spaces[0].write).toBe(false);
  });
});

test("every tool is covered by a test for locked spaces", async () => {
  const { tools } = await api.mcp(token, "tools/list", {});
  // A new tool must go through `access` too: add a test above, then its name
  expect(tools.map((t: { name: string }) => t.name).sort()).toEqual([
    "create_item",
    "create_space",
    "delete_item",
    "get_item",
    "list_items",
    "list_spaces",
    "overview",
    "update_item",
  ]);
});

describe("modes", () => {
  test("all spaces includes future ones, selected does not", async () => {
    const all = await api.connect(user, ALL);
    await createSpace(user, "Later");
    const names = async (accessToken: string) =>
      (await api.tool(accessToken, "list_spaces")).data.map(
        (s: { name: string }) => s.name,
      );
    expect(await names(all.access_token)).toContain("Later");
    expect(await names(token)).toEqual(["Open", "Reading"]);
    expect(
      (await api.tool(all.access_token, "get_item", { id: inboxItem.id })).data
        .title,
    ).toBe("Secret inbox item");
  });

  test("other users' data stays out of reach with access to all", async () => {
    const stranger = await createUser();
    const { access_token } = await api.connect(stranger, ALL);
    expect((await api.tool(access_token, "overview")).data.openTasks).toBe(0);
    for (const id of [openTask.id, inboxItem.id]) {
      expect((await api.tool(access_token, "get_item", { id })).text).toBe(
        "Item not found",
      );
    }
  });
});

describe("changing rights", () => {
  const save = (who: User, body: unknown) =>
    api.rest(who, "PUT", `/api/connections/${connectionId}/access`, body);

  test("applies at once to a token that is still valid", async () => {
    const read = () => api.tool(token, "get_item", { id: openTask.id });
    const write = () =>
      api.tool(token, "update_item", { id: openTask.id, starred: true });
    expect((await write()).isError).toBe(false);

    expect((await save(user, selected([[open, "read"]]))).status).toBe(200);
    expect((await read()).isError).toBe(false);
    expect((await write()).text).toContain("may only read this space");

    await save(user, selected([]));
    expect((await read()).text).toBe("Item not found");
    expect((await write()).text).toBe("Item not found");

    await save(user, ALL);
    expect((await write()).isError).toBe(false);
  });

  test("a write that is already running does not outlive the right", async () => {
    const all = await api.connect(user, ALL);
    const note = await createItem(user, open, "Note", { kind: "note" });
    const calls = [
      ["create_item", { title: "Late", space: open.id }],
      ["update_item", { id: openTask.id, title: "Late" }],
      ["delete_item", { id: note.id }],
      ["create_space", { name: "Late" }],
    ] as const;
    // The user is just saving: the tools still see the old rights, then wait
    const pending = await sequelize.transaction(async (transaction) => {
      await McpClientAccess.update(
        { mode: "selected" },
        { where: { userId: user.id }, transaction },
      );
      const started = calls.map(([tool, args]) =>
        api.tool(all.access_token, tool, args),
      );
      await Bun.sleep(300);
      return started;
    });
    for (const result of await Promise.all(pending)) {
      expect(result.isError).toBe(true);
    }
    await openTask.reload();
    expect(openTask.title).toBe("Open task");
    expect(await Item.count({ where: { id: note.id } })).toBe(1);
    expect(await Item.count({ where: { title: "Late" } })).toBe(0);
    expect(await Space.count({ where: { name: "Late" } })).toBe(0);
  });

  test("writing without reading grants nothing", async () => {
    const rights = { read: false, write: true };
    const { body } = await save(user, {
      mode: "selected",
      inbox: rights,
      spaces: [{ id: open.id, ...rights }],
    });
    expect(body).toEqual({
      mode: "selected",
      inbox: { read: false, write: false },
      spaces: [],
    });
  });

  test("only the owner sees and changes the rights", async () => {
    const stranger = await createUser();
    expect((await save(stranger, ALL)).status).toBe(404);
    expect((await api.rest(stranger, "GET", "/api/connections")).body).toEqual(
      [],
    );
    const [mine] = (await api.rest(user, "GET", "/api/connections")).body;
    expect(mine.access.mode).toBe("selected");
    expect(mine.access.spaces).toHaveLength(2);
  });

  test("another user's space cannot be granted", async () => {
    const stranger = await createUser();
    const foreign = await createSpace(stranger, "Foreign");
    const { body } = await save(user, selected([[foreign, "write"]]));
    expect(body.spaces).toEqual([]);
    expect(await McpSpaceAccess.count({ where: { spaceId: foreign.id } })).toBe(
      0,
    );
  });

  test("invalid settings are refused and change nothing", async () => {
    for (const body of [{}, { ...ALL, mode: "everything" }, { mode: "all" }]) {
      expect((await save(user, body)).status).toBe(400);
    }
    expect((await api.tool(token, "list_spaces")).data).toHaveLength(2);
  });

  test("missing or unknown state means no access", async () => {
    await McpClientAccess.update(
      { mode: "other" },
      { where: { userId: user.id }, validate: false },
    );
    expect((await api.tool(token, "list_spaces")).data).toEqual([]);
    await McpConnection.update(
      { accessId: null },
      { where: { id: connectionId } },
    );
    expect((await api.tool(token, "list_spaces")).data).toEqual([]);
    expect((await api.tool(token, "create_item", { title: "x" })).isError).toBe(
      true,
    );
  });

  test("deleting a space removes its rights", async () => {
    await open.destroy();
    expect((await api.tool(token, "list_spaces")).data).toHaveLength(1);
    expect(await McpSpaceAccess.count({ where: { spaceId: open.id } })).toBe(0);
  });
});

describe("signing in again", () => {
  test("a refreshed token keeps the limits", async () => {
    const first = await api.connect(user, selected([[open, "read"]]));
    const next = await api.token({
      grant_type: "refresh_token",
      client_id: first.clientId,
      refresh_token: first.refresh_token,
    });
    expect((await api.tool(next.access_token, "list_spaces")).data).toEqual([
      expect.objectContaining({ name: "Open", access: "read" }),
    ]);
  });

  test("the last rights are suggested, also after disconnecting", async () => {
    const clientId = await api.register("Same Client");
    const { connectionId: id } = await api.connect(
      user,
      selected([[open, "read"]]),
      { clientId, scope: "read" },
    );
    await api.rest(user, "DELETE", `/api/connections/${id}`);

    const suggestion = async (who: User, client: string) => {
      const { request } = await api.authorize(client);
      const path = `/api/connections/request?request=${encodeURIComponent(request)}`;
      return (await api.rest(who, "GET", path)).body.previous;
    };
    const expected = {
      scope: "read",
      access: {
        mode: "selected",
        inbox: { read: false, write: false },
        spaces: [{ id: open.id, read: true, write: false }],
      },
    };
    expect(await suggestion(user, clientId)).toEqual(expected);
    // The same program after registering anew
    const again = await api.register("Same Client");
    expect(await suggestion(user, again)).toEqual(expected);
    // Not for other programs or other users
    expect(await suggestion(user, await api.register("Other"))).toBeNull();
    expect(await suggestion(await createUser(), clientId)).toBeNull();
  });

  test("allowing without choosing spaces is refused", async () => {
    const { request } = await api.authorize(await api.register());
    const { status } = await api.rest(
      user,
      "POST",
      "/api/connections/decision",
      { request, allow: true, scope: "write" },
    );
    expect(status).toBe(400);
  });
});

describe("migration", () => {
  /** A connection as a version without access rights leaves it behind. */
  async function makeLegacy(id: string) {
    const connection = await McpConnection.findByPk(id);
    const accessId = connection?.accessId;
    await connection?.update({ accessId: null });
    return accessId;
  }

  test("existing connections keep full access", async () => {
    const before = await api.connect(user, ALL);
    await McpClientAccess.destroy({
      where: { id: (await makeLegacy(before.connectionId)) ?? "" },
    });
    await migrateConnectionAccess();
    await migrateConnectionAccess();

    const t = before.access_token;
    expect((await api.tool(t, "list_spaces")).data).toHaveLength(3);
    expect((await api.tool(t, "get_item", { id: inboxItem.id })).isError).toBe(
      false,
    );
    expect(
      (await api.tool(t, "update_item", { id: lockedTask.id, done: true }))
        .isError,
    ).toBe(false);
    expect((await api.tool(t, "create_space", { name: "New" })).isError).toBe(
      false,
    );
  });

  test("limits survive a rollback and a new update", async () => {
    await makeLegacy(connectionId);
    await migrateConnectionAccess();
    expect((await api.tool(token, "list_spaces")).data).toHaveLength(2);
  });
});

test("the app itself is not limited", async () => {
  const path = `/api/items/${lockedTask.id}`;
  const moved = await api.rest(user, "PATCH", path, { spaceId: open.id });
  expect(moved.body.spaceId).toBe(open.id);
  expect((await api.rest(user, "DELETE", path)).status).toBe(204);
  const stranger = await createUser();
  const foreign = `/api/items/${openTask.id}`;
  expect(
    (await api.rest(stranger, "PATCH", foreign, { done: true })).status,
  ).toBe(404);
  expect((await api.rest(stranger, "DELETE", foreign)).status).toBe(404);
});
