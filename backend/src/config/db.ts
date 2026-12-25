import { DataTypes, Model, Sequelize } from "sequelize";
import { env } from "@/config/env";
import { RECURRENCES, type Recurrence } from "@/services/recurrence.ts";

export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: "postgres",
  logging: false,
});

// User Model
export class User extends Model {
  declare id: string;
  declare oidcSub: string;
  declare email?: string;
  declare name?: string;
  declare reviewDay: number;
  declare reviewTime: string;
  declare timezone: string;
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
      unique: true,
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
    // "daily" | "weekdays" | "weekly" | "monthly"; only set together with dueDate
    recurrence: {
      type: DataTypes.STRING(16),
      allowNull: true,
      validate: { isIn: [RECURRENCES as unknown as string[]] },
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
      unique: true,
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
  },
);

// ApiKey Model: personal access keys for the MCP server. Only a SHA-256 hash
// of the key is stored; the plain key is shown once when it is created.
export const API_KEY_SCOPES = ["read", "write"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export class ApiKey extends Model {
  declare id: string;
  declare userId: string;
  declare name: string;
  declare scope: ApiKeyScope;
  declare tokenHash: string;
  /** First characters of the key, shown in the list to recognise it */
  declare prefix: string;
  declare createdAt: Date;
  declare lastUsedAt: Date | null;
  declare expiresAt: Date | null;
}

ApiKey.init(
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
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    scope: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "write",
      validate: { isIn: [API_KEY_SCOPES as unknown as string[]] },
    },
    tokenHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
      unique: true,
    },
    prefix: {
      type: DataTypes.STRING(16),
      allowNull: false,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: "ApiKey",
    tableName: "ApiKey",
    timestamps: false,
    indexes: [{ fields: ["userId"] }],
  },
);

// McpConnection Model: an AI assistant the user has signed in to the MCP
// server (OAuth). Deleting it also deletes its tokens and ends the access.
export const MCP_SCOPES = ["read", "write"] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

export class McpConnection extends Model {
  declare id: string;
  declare userId: string;
  /** SHA-256 hash of the OAuth client id */
  declare clientHash: string;
  /** Name the client gave itself, e.g. "Claude Code" */
  declare clientName: string;
  declare scope: McpScope;
  declare createdAt: Date;
  declare lastUsedAt: Date | null;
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

User.hasMany(ApiKey, { foreignKey: "userId", as: "apiKeys" });
ApiKey.belongsTo(User, { foreignKey: "userId", as: "user" });

User.hasMany(McpConnection, { foreignKey: "userId", as: "mcpConnections" });
McpConnection.belongsTo(User, { foreignKey: "userId", as: "user" });

McpConnection.hasMany(McpToken, { foreignKey: "connectionId", as: "tokens" });
McpToken.belongsTo(McpConnection, {
  foreignKey: "connectionId",
  as: "connection",
});
