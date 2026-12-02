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

export interface Item {
  id: string;
  ownerId: string;
  spaceId: string | null;
  kind: ItemKind;
  title: string;
  body: string | null;
  done: boolean;
  priority: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  space?: Pick<Space, "id" | "name" | "color" | "icon">;
}
