export interface User {
  id: string;
  email: string | null;
  name: string | null;
}

export interface Space {
  id: string;
  name: string;
  color: string;
  icon: string;
  position: number;
}

export type ItemKind = "inbox" | "task" | "someday" | "note";

export type FixedRecurrence = "daily" | "weekdays" | "weekly" | "monthly";
export type RecurrenceUnit = "days" | "weeks" | "months" | "years";
/** A fixed rule or a custom interval such as "3-months" */
export type Recurrence = FixedRecurrence | `${number}-${RecurrenceUnit}`;

export interface Item {
  id: string;
  ownerId: string;
  spaceId: string | null;
  kind: ItemKind;
  title: string;
  body: string | null;
  /** Optional http(s) or obsidian:// link */
  link: string | null;
  done: boolean;
  priority: boolean;
  position: number;
  /** "YYYY-MM-DD" */
  dueDate: string | null;
  /** "HH:MM", only set together with dueDate */
  dueTime: string | null;
  /** Repeat rule, only set together with dueDate */
  recurrence: Recurrence | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  space?: Pick<Space, "id" | "name" | "color" | "icon">;
}

export interface Settings {
  /** 0 = Sonntag … 6 = Samstag */
  reviewDay: number;
  /** "HH:MM" */
  reviewTime: string;
  /** IANA time zone, e.g. "Europe/Berlin" */
  timezone: string;
  lastReviewAt: string | null;
}

export type McpScope = "read" | "write";

export const SCOPE_LABEL: Record<McpScope, string> = {
  read: "Nur lesen",
  write: "Lesen und ändern",
};

/** An AI assistant that is signed in to the MCP server */
export interface McpConnection {
  id: string;
  /** Name the assistant gave itself, e.g. "Claude Code" */
  name: string;
  scope: McpScope;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Shown on the consent page before an assistant is connected */
export interface ConnectionRequest {
  clientName: string;
  /** The most the assistant asked for */
  scope: McpScope;
  redirectTarget: string;
}
