import pg from "pg";
import { DataTypes, Model, Sequelize } from "sequelize";
import { env } from "@/config/env";
import { LANGUAGES, type Language } from "@/i18n.ts";
import { RECURRENCE_PATTERN, type Recurrence } from "@/services/recurrence.ts";

export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: "postgres",
  // Passed explicitly so that it ends up in the bundle; otherwise Bun would
  // download it from npm on every container start.
  dialectModule: pg,
  logging: false,
});

/**
 * Unique column as a named index. With `unique: true` on the column,
 * `sync({ alter: true })` would add another constraint on every start. The name
 * is the one PostgreSQL gave the first constraint, so existing databases keep it.
 */
function uniqueIndex(table: string, column: string) {
  return { unique: true, fields: [column], name: `${table}_${column}_key` };
}

// User Model
export class User extends Model {
  declare id: string;
  declare oidcSub: string;
  declare email?: string;
  declare name?: string;
  declare reviewDay: number;
  declare reviewTime: string;
  declare timezone: string;
  declare language: Language;
  declare lastReviewAt: Date | null;
  declare lastReviewReminderFor: string | null;
  declare createdAt: Date;
  declare spaces?: Space[];
}

User.init(
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
    },
    oidcSub: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    // Weekly review: day of week (0 = Sunday ... 6 = Saturday) and local time "HH:MM"
    reviewDay: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    reviewTime: {
      type: DataTypes.STRING(5),
      allowNull: false,
      defaultValue: "18:00",
    },
    // IANA time zone used for review and reminder times, e.g. "Europe/Berlin"
    timezone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Europe/Berlin",
    },
    // Language of the interface and of push notifications. New users start with
    // the language of their browser (see routes/auth.ts); the default is only
    // for accounts from the time when the app was German only.
    language: {
      type: DataTypes.STRING(5),
      allowNull: false,
      defaultValue: "de",
      validate: { isIn: [LANGUAGES as unknown as string[]] },
    },
    lastReviewAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Local date ("YYYY-MM-DD") of the review slot the last reminder was sent for
    lastReviewReminderFor: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "User",
    tableName: "User",
    timestamps: false,
    indexes: [uniqueIndex("User", "oidcSub")],
  },
);

// Space Model
export class Space extends Model {
  declare id: string;
  declare name: string;
  declare color: string;
  declare icon: string;
  declare position: number;
  declare ownerId: string;
  declare createdAt: Date;
  declare owner?: User;
  declare items?: Item[];
}

Space.init(
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    color: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "#3E7C6B",
    },
    icon: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "folder",
    },
    position: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    ownerId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "Space",
    tableName: "Space",
    timestamps: false,
  },
);

// Item Model
// One model for everything the user captures. An item starts in the inbox
// (kind "inbox", no space) and gets a kind and a space while sorting.
export const ITEM_KINDS = ["inbox", "task", "someday", "note"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export class Item extends Model {
  declare id: string;
  declare ownerId: string;
  declare spaceId: string | null;
  declare kind: ItemKind;
  declare title: string;
  declare body: string | null;
  /** Optional link, e.g. to an Obsidian note (obsidian://…) or a web page */
  declare link: string | null;
  declare done: boolean;
  declare priority: boolean;
  declare position: number;
  declare dueDate: string | null;
  declare dueTime: string | null;
  /** Repeat rule; ticking the task off creates the next one */
  declare recurrence: Recurrence | null;
  declare remindedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
  declare completedAt: Date | null;
  declare space?: Space;
}

Item.init(
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
    },
    ownerId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    spaceId: {
      type: DataTypes.STRING,
      allowNull: true,
      references: {
        model: Space,
        key: "id",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    kind: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "inbox",
      validate: { isIn: [ITEM_KINDS as unknown as string[]] },
    },
    title: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    body: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    link: {
      type: DataTypes.STRING(2000),
      allowNull: true,
    },
    done: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    priority: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    position: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Due date "YYYY-MM-DD" and optional local time "HH:MM" (user's time zone)
    dueDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    dueTime: {
      type: DataTypes.STRING(5),
      allowNull: true,
    },
    // "daily", "weekdays", "weekly", "monthly" or a custom interval such as
    // "3-months"; only set together with dueDate
    recurrence: {
      type: DataTypes.STRING(16),
      allowNull: true,
      validate: { is: RECURRENCE_PATTERN },
    },
    // When the push reminder for dueDate + dueTime was sent
    remindedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: "Item",
    tableName: "Item",
    timestamps: false,
    indexes: [{ fields: ["ownerId", "kind"] }, { fields: ["spaceId", "kind"] }],
  },
);

// PushSubscription Model: one per device/browser that allowed notifications
export class PushSubscription extends Model {
  declare id: string;
  declare userId: string;
  declare endpoint: string;
  declare p256dh: string;
  declare auth: string;
  declare userAgent: string | null;
  declare createdAt: Date;
}

PushSubscription.init(
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: User,
        key: "id",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    endpoint: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    p256dh: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    auth: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    userAgent: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "PushSubscription",
    tableName: "PushSubscription",
    timestamps: false,
    indexes: [uniqueIndex("PushSubscription", "endpoint")],
  },
);

// Scopes of the MCP server; "write" includes reading
export const MCP_SCOPES = ["read", "write"] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

// McpClientAccess Model: which spaces an AI assistant may read and change.
// Belongs to the user and the client and outlives the connection, so that
// signing in again does not lift the limits.
export const ACCESS_MODES = ["all", "selected"] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];

export class McpClientAccess extends Model {
  declare id: string;
  declare userId: string;
  /** SHA-256 hash of the OAuth client id */
  declare clientHash: string;
  declare clientName: string;
  /** Scope granted last, suggested again on the next sign-in */
  declare scope: McpScope;
  /** "all" includes future spaces; "selected" only those in McpSpaceAccess */
  declare mode: AccessMode;
  declare inboxRead: boolean;
  declare inboxWrite: boolean;
  declare updatedAt: Date;
  declare spaces?: McpSpaceAccess[];
}

McpClientAccess.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
      defaultValue: DataTypes.UUIDV4,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: { model: User, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    clientHash: { type: DataTypes.STRING(64), allowNull: false },
    clientName: { type: DataTypes.STRING(200), allowNull: false },
    scope: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [MCP_SCOPES as unknown as string[]] },
    },
    mode: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "selected",
      validate: { isIn: [ACCESS_MODES as unknown as string[]] },
    },
    inboxRead: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    inboxWrite: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "McpClientAccess",
    tableName: "McpClientAccess",
    timestamps: false,
    indexes: [
      {
        unique: true,
        fields: ["userId", "clientHash"],
        name: "McpClientAccess_userId_clientHash_key",
      },
    ],
  },
);

// McpSpaceAccess Model: rights for one space in the mode "selected". A space
// without a row is not accessible.
export class McpSpaceAccess extends Model {
  declare accessId: string;
  declare spaceId: string;
  declare canRead: boolean;
  declare canWrite: boolean;
}

McpSpaceAccess.init(
  {
    accessId: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
      references: { model: McpClientAccess, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    spaceId: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
      references: { model: Space, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    canRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    canWrite: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    modelName: "McpSpaceAccess",
    tableName: "McpSpaceAccess",
    timestamps: false,
  },
);

// McpConnection Model: an AI assistant the user has signed in to the MCP
// server (OAuth). Deleting it also deletes its tokens and ends the access.
export class McpConnection extends Model {
  declare id: string;
  declare userId: string;
  /** SHA-256 hash of the OAuth client id */
  declare clientHash: string;
  /** Name the client gave itself, e.g. "Claude Code" */
  declare clientName: string;
  declare scope: McpScope;
  /**
   * What the client may access. Only null for connections made by a version
   * without access rights; migrateConnectionAccess fills it in on startup.
   * Null means no access.
   */
  declare accessId: string | null;
  declare createdAt: Date;
  declare lastUsedAt: Date | null;
  declare access?: McpClientAccess | null;
}

McpConnection.init(
  {
    id: { type: DataTypes.STRING, primaryKey: true, allowNull: false },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: { model: User, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    clientHash: { type: DataTypes.STRING(64), allowNull: false },
    clientName: { type: DataTypes.STRING(200), allowNull: false },
    scope: {
      type: DataTypes.STRING(10),
      allowNull: false,
      validate: { isIn: [MCP_SCOPES as unknown as string[]] },
    },
    accessId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: McpClientAccess, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    lastUsedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: "McpConnection",
    tableName: "McpConnection",
    timestamps: false,
    indexes: [{ fields: ["userId"] }],
  },
);

// McpToken Model: access and refresh tokens of a connection, stored only as
// SHA-256 hashes.
export type McpTokenKind = "access" | "refresh";

export class McpToken extends Model {
  declare tokenHash: string;
  declare connectionId: string;
  declare kind: McpTokenKind;
  declare expiresAt: Date;
  /** Refresh tokens: when it was replaced by a new one */
  declare usedAt: Date | null;
}

McpToken.init(
  {
    tokenHash: {
      type: DataTypes.STRING(64),
      primaryKey: true,
      allowNull: false,
    },
    connectionId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: { model: McpConnection, key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    kind: { type: DataTypes.STRING(10), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    usedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: "McpToken",
    tableName: "McpToken",
    timestamps: false,
    indexes: [{ fields: ["connectionId"] }],
  },
);

// Define Relationships
User.hasMany(Space, { foreignKey: "ownerId", as: "spaces" });
Space.belongsTo(User, { foreignKey: "ownerId", as: "owner" });

User.hasMany(Item, { foreignKey: "ownerId", as: "items" });
Item.belongsTo(User, { foreignKey: "ownerId", as: "owner" });

Space.hasMany(Item, { foreignKey: "spaceId", as: "items" });
Item.belongsTo(Space, { foreignKey: "spaceId", as: "space" });

User.hasMany(PushSubscription, {
  foreignKey: "userId",
  as: "pushSubscriptions",
});
PushSubscription.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(McpConnection, { foreignKey: "userId", as: "mcpConnections" });
McpConnection.belongsTo(User, { foreignKey: "userId", as: "user" });

McpConnection.hasMany(McpToken, { foreignKey: "connectionId", as: "tokens" });
McpToken.belongsTo(McpConnection, {
  foreignKey: "connectionId",
  as: "connection",
});

McpClientAccess.hasMany(McpSpaceAccess, {
  foreignKey: "accessId",
  as: "spaces",
});
McpSpaceAccess.belongsTo(McpClientAccess, {
  foreignKey: "accessId",
  as: "access",
});

McpClientAccess.hasMany(McpConnection, {
  foreignKey: "accessId",
  as: "connections",
});
McpConnection.belongsTo(McpClientAccess, {
  foreignKey: "accessId",
  as: "access",
});
