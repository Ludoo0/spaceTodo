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

export type Recurrence = "daily" | "weekdays" | "weekly" | "monthly";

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

export type ApiKeyScope = "read" | "write";

export interface ApiKey {
  id: string;
  name: string;
  scope: ApiKeyScope;
  /** First characters of the key, e.g. "st_AbC1234" */
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
}

/** Only returned once, right after creating a key */
export interface CreatedApiKey extends ApiKey {
  key: string;
}
