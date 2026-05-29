import { capsule, mutation, query, string, table } from "lakebed/server";
import {
  generateSlug,
  padNum,
  unpadNum,
} from "../shared/slug";
import type { AccessRole, Wheel, Entry, Spin, AccessLevel } from "../shared/types";

type Ctx = Parameters<Parameters<typeof query>[0]>[0];

function roleFor(ctx: Ctx, wheel: { ownerId: string; accessLevel: string } | null): AccessRole {
  if (!wheel) return "none";
  if (wheel.ownerId === ctx.auth.userId) return "owner";
  if (wheel.accessLevel === "editable") return "editor";
  if (wheel.accessLevel === "view_and_spin") return "viewer";
  return "none";
}

function rowToWheel(row: any): Wheel {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ownerId: row.ownerId,
    accessLevel: row.accessLevel as AccessLevel,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToEntry(row: any): Entry {
  return {
    id: row.id,
    wheelId: row.wheelId,
    name: row.name,
    hitCount: unpadNum(row.hitCount),
    order: unpadNum(row.order),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToSpin(row: any): Spin {
  return {
    id: row.id,
    wheelId: row.wheelId,
    winnerName: row.winnerName,
    entryId: row.entryId,
    timestamp: row.timestamp,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export default capsule({
  schema: {
    wheels: table({
      slug: string(),
      name: string(),
      ownerId: string(),
      accessLevel: string(),
    }),
    entries: table({
      wheelId: string(),
      name: string(),
      hitCount: string(),
      order: string(),
    }),
    spinHistory: table({
      wheelId: string(),
      winnerName: string(),
      entryId: string(),
      timestamp: string(),
    }),
    wheelAccess: table({
      userId: string(),
      wheelId: string(),
      slug: string(),
    }),
  },
  queries: {},
  mutations: {},
});
