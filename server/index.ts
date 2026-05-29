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

function accessibleWheelIds(ctx: Ctx): Set<string> {
  const ids = new Set<string>();
  for (const w of ctx.db.wheels.where("ownerId", ctx.auth.userId).all()) {
    ids.add(w.id);
  }
  for (const a of ctx.db.wheelAccess.where("userId", ctx.auth.userId).all()) {
    ids.add(a.wheelId as string);
  }
  return ids;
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
  queries: {
    getAccessibleWheels: query((ctx) => {
      const ids = accessibleWheelIds(ctx);
      const wheels: Wheel[] = [];
      for (const id of ids) {
        const row = ctx.db.wheels.get(id);
        if (row) wheels.push(rowToWheel(row));
      }
      wheels.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
      return wheels;
    }),

    getMyWheelOwnership: query((ctx) => {
      const out: Record<string, true> = {};
      for (const w of ctx.db.wheels.where("ownerId", ctx.auth.userId).all()) {
        out[w.id] = true;
      }
      return out;
    }),

    getAccessibleEntries: query((ctx) => {
      const ids = accessibleWheelIds(ctx);
      const out: Entry[] = [];
      for (const id of ids) {
        for (const e of ctx.db.entries.where("wheelId", id).all()) {
          out.push(rowToEntry(e));
        }
      }
      out.sort((a, b) =>
        a.wheelId === b.wheelId ? a.order - b.order : a.wheelId < b.wheelId ? -1 : 1
      );
      return out;
    }),

    getAccessibleSpins: query((ctx) => {
      const ids = accessibleWheelIds(ctx);
      const out: Spin[] = [];
      for (const id of ids) {
        for (const s of ctx.db.spinHistory.where("wheelId", id).all()) {
          out.push(rowToSpin(s));
        }
      }
      out.sort((a, b) => (a.timestamp > b.timestamp ? -1 : 1));
      return out;
    }),
  },
  mutations: {},
});
