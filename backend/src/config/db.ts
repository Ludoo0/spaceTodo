import { DataTypes, Model, Sequelize } from "sequelize";
import { env } from "@/config/env";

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
  declare done: boolean;
  declare priority: boolean;
  declare position: number;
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
  },
  {
    sequelize,
    modelName: "Item",
    tableName: "Item",
    timestamps: false,
    indexes: [{ fields: ["ownerId", "kind"] }, { fields: ["spaceId", "kind"] }],
  },
);

// Define Relationships
User.hasMany(Space, { foreignKey: "ownerId", as: "spaces" });
Space.belongsTo(User, { foreignKey: "ownerId", as: "owner" });

User.hasMany(Item, { foreignKey: "ownerId", as: "items" });
Item.belongsTo(User, { foreignKey: "ownerId", as: "owner" });

Space.hasMany(Item, { foreignKey: "spaceId", as: "items" });
Item.belongsTo(Space, { foreignKey: "spaceId", as: "space" });
