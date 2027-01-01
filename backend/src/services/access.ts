import { Op, type Transaction, type WhereOptions } from "sequelize";
import {
  McpClientAccess,
  McpConnection,
  type McpScope,
  McpSpaceAccess,
  Space,
} from "@/config/db.ts";

// Who may see and change what. Every item and space that the services and the
// MCP tools touch goes through an `Access`, so the rules live only here.
// Anything that is not clearly allowed is refused.

/** What the user set for one space or for the inbox. */
export interface Rights {
  read: boolean;
  write: boolean;
}

const NONE: Rights = { read: false, write: false };

/** The choice the user makes for an AI assistant. */
export interface AccessSettings {
  /** "all" includes spaces created later; "selected" only the ones listed */
  mode: "all" | "selected";
  inbox: Rights;
  spaces: ({ id: string } & Rights)[];
}

/** Something the client can see but not change. The message is for the client. */
export class AccessError extends Error {}

export class Access {
  constructor(
    readonly userId: string,
    private readonly all: Rights,
    private readonly inbox: Rights,
    private readonly spaces: ReadonlyMap<string, Rights>,
    /** Signed in read-only, so the settings cannot allow writing */
    private readonly readOnly = false,
    private readonly reload?: (transaction: Transaction) => Promise<Access>,
  ) {}

  /**
   * The current rights, unchangeable until the transaction ends. Everything
   * that writes has to check these and not the ones loaded earlier.
   */
  async locked(transaction: Transaction): Promise<Access> {
    return this.reload ? this.reload(transaction) : this;
  }

  /** `null` stands for the inbox, here and in the other methods. */
  canRead(spaceId: string | null): boolean {
    if (this.all.read) return true;
    return this.chosen(spaceId).read;
  }

  /** Changing always needs reading too. */
  canWrite(spaceId: string | null): boolean {
    if (!this.canRead(spaceId)) return false;
    if (this.all.read) return this.all.write;
    return this.chosen(spaceId).write;
  }

  assertWrite(spaceId: string | null): void {
    if (this.canWrite(spaceId)) return;
    this.assertNotReadOnly();
    throw new AccessError(
      spaceId === null
        ? "This connection is not allowed to change the inbox. The user can allow it in the SpaceTodo settings."
        : "This connection may only read this space, not change it. The user can allow it in the SpaceTodo settings.",
    );
  }

  /** A new space is outside every selection, so this needs access to all. */
  assertCreateSpace(): void {
    if (this.all.read && this.all.write) return;
    this.assertNotReadOnly();
    throw new AccessError(
      "This connection is not allowed to create spaces: that needs write access to all spaces. The user can allow it in the SpaceTodo settings.",
    );
  }

  private assertNotReadOnly(): void {
    if (!this.readOnly) return;
    throw new AccessError(
      "This connection is read-only. To allow changes, the user has to disconnect it in the SpaceTodo settings and sign in again.",
    );
  }

  /** Conditions for loading items: own, readable and matching `filters`. */
  itemWhere(...filters: WhereOptions[]): WhereOptions {
    return {
      [Op.and]: [{ ownerId: this.userId }, this.readableItems(), ...filters],
    };
  }

  /** Conditions for loading spaces: own, readable and matching `filters`. */
  spaceWhere(...filters: WhereOptions[]): WhereOptions {
    return {
      [Op.and]: [
        { ownerId: this.userId },
        this.all.read ? {} : { id: { [Op.in]: this.readableSpaceIds() } },
        ...filters,
      ],
    };
  }

  private chosen(spaceId: string | null): Rights {
    return (spaceId === null ? this.inbox : this.spaces.get(spaceId)) ?? NONE;
  }

  private readableSpaceIds(): string[] {
    return [...this.spaces.keys()].filter((id) => this.canRead(id));
  }

  private readableItems(): WhereOptions {
    if (this.all.read) return {};
    // An empty list matches nothing
    const inSpaces = { spaceId: { [Op.in]: this.readableSpaceIds() } };
    return this.canRead(null)
      ? { [Op.or]: [inSpaces, { spaceId: null }] }
      : inSpaces;
  }
}

/** The user in their own browser session. */
export function fullAccess(userId: string): Access {
  return new Access(userId, { read: true, write: true }, NONE, new Map());
}

/**
 * What a connected AI assistant may do right now. Read from the database for
 * every tool call, so changes in the settings apply immediately, whatever
 * token the assistant holds.
 *
 * With a transaction, the rights cannot change until it ends. Writing uses
 * this (see `Access.locked`), so that no change slips through after the user
 * has taken the right away.
 */
export async function connectionAccess(
  userId: string,
  connectionId: string,
  transaction?: Transaction,
): Promise<Access> {
  const lock = transaction ? { transaction, lock: transaction.LOCK.SHARE } : {};
  const reload = (t: Transaction) => connectionAccess(userId, connectionId, t);
  const connection = await McpConnection.findOne({
    where: { id: connectionId, userId },
    ...lock,
  });
  const readOnly = connection?.scope !== "write";
  const grant = (all: Rights, inbox: Rights, spaces: Map<string, Rights>) =>
    new Access(userId, all, inbox, spaces, readOnly, reload);
  const denied = grant(NONE, NONE, new Map());

  if (!connection?.accessId) return denied;
  const access = await McpClientAccess.findOne({
    where: { id: connection.accessId, userId },
    ...lock,
  });
  if (!access) return denied;

  // The scope granted at the sign-in is the upper limit
  const limit = (read: boolean, write: boolean): Rights => ({
    read,
    write: read && write && !readOnly,
  });
  if (access.mode === "all") return grant(limit(true, true), NONE, new Map());
  if (access.mode !== "selected") return denied;

  // After the lock, so that these belong to the rights just read
  const spaces = await McpSpaceAccess.findAll({
    where: { accessId: access.id },
    transaction,
  });
  return grant(
    NONE,
    limit(access.inboxRead, access.inboxWrite),
    new Map(spaces.map((s) => [s.spaceId, limit(s.canRead, s.canWrite)])),
  );
}

// ---------- settings ----------

export function toAccessSettings(access: McpClientAccess): AccessSettings {
  return {
    mode: access.mode,
    inbox: { read: access.inboxRead, write: access.inboxWrite },
    spaces: (access.spaces ?? []).map((s) => ({
      id: s.spaceId,
      read: s.canRead,
      write: s.canWrite,
    })),
  };
}

/** Writing needs reading, and is never stored for a read-only connection. */
function normalize(rights: Rights, scope: McpScope): Rights {
  return {
    read: rights.read,
    write: rights.read && rights.write && scope === "write",
  };
}

/**
 * Stores the rights of a client. They belong to the user and the client, not
 * to the connection, so they survive a sign-out and a new sign-in.
 */
export async function saveAccess(
  client: {
    userId: string;
    clientHash: string;
    clientName: string;
    scope: McpScope;
  },
  settings: AccessSettings,
  transaction: Transaction,
): Promise<McpClientAccess> {
  const { userId, clientHash, clientName, scope } = client;
  const inbox = normalize(settings.inbox, scope);
  const values = {
    clientName,
    scope,
    mode: settings.mode,
    inboxRead: inbox.read,
    inboxWrite: inbox.write,
    updatedAt: new Date(),
  };
  const [access] = await McpClientAccess.findOrCreate({
    where: { userId, clientHash },
    defaults: { ...values, userId, clientHash },
    transaction,
  });
  // Also locks the row, so that two saves cannot mix their spaces
  await access.update(values, { transaction });

  // Unknown, deleted and other users' spaces are left out
  const own = await Space.findAll({
    where: { ownerId: userId },
    attributes: ["id"],
    transaction,
  });
  const chosen = new Map(settings.spaces.map((s) => [s.id, s]));
  const rows = own.flatMap(({ id }) => {
    const rights = normalize(chosen.get(id) ?? NONE, scope);
    return rights.read
      ? [
          {
            accessId: access.id,
            spaceId: id,
            canRead: rights.read,
            canWrite: rights.write,
          },
        ]
      : [];
  });
  await McpSpaceAccess.destroy({ where: { accessId: access.id }, transaction });
  await McpSpaceAccess.bulkCreate(rows, { transaction });
  return access;
}

/**
 * The rights to suggest when a client signs in again. Many clients register
 * anew and get a new id, so the name counts too. Then a restricted entry wins:
 * the user sees the suggestion and would notice missing access sooner than
 * too much of it.
 */
export async function previousAccess(
  userId: string,
  clientHash: string,
  clientName: string,
): Promise<McpClientAccess | null> {
  const include = [{ association: "spaces" }];
  const same = await McpClientAccess.findOne({
    where: { userId, clientHash },
    include,
  });
  if (same) return same;
  const named = await McpClientAccess.findAll({
    where: { userId, clientName },
    include,
    order: [["updatedAt", "DESC"]],
  });
  return (
    named.find((a) => a.mode !== "all" || a.scope !== "write") ??
    named[0] ??
    null
  );
}
