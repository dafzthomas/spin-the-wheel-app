export type AccessLevel = "view_and_spin" | "editable";

export type Wheel = {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  accessLevel: AccessLevel;
  createdAt: string;
  updatedAt: string;
};

export type Entry = {
  id: string;
  wheelId: string;
  name: string;
  hitCount: number;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type Spin = {
  id: string;
  wheelId: string;
  winnerName: string;
  entryId: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
};

export type AccessRole = "owner" | "editor" | "viewer" | "none";
