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

function canEditWheel(ctx: Ctx, wheelId: string): boolean {
  const w = ctx.db.wheels.get(wheelId);
  if (!w) return false;
  if (w.ownerId === ctx.auth.userId) return true;
  return w.accessLevel === "editable";
}

function isWheelOwner(ctx: Ctx, wheelId: string): boolean {
  const w = ctx.db.wheels.get(wheelId);
  return !!w && w.ownerId === ctx.auth.userId;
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
  mutations: {
    createWheel: mutation((ctx: Ctx, name: string): string => {
      const trimmed = name.trim().slice(0, 80);
      const safeName = trimmed || "Untitled wheel";
      let slug = generateSlug();
      for (let i = 0; i < 5; i++) {
        const exists = ctx.db.wheels.where("slug", slug).all().length > 0;
        if (!exists) break;
        slug = generateSlug();
      }
      ctx.db.wheels.insert({
        slug,
        name: safeName,
        ownerId: ctx.auth.userId,
        accessLevel: "view_and_spin",
      });
      return slug;
    }),

    enterWheel: mutation((ctx: Ctx, slug: string): string | null => {
      const matches = ctx.db.wheels.where("slug", slug).all();
      const wheel = matches[0];
      if (!wheel) return null;
      if (wheel.ownerId === ctx.auth.userId) return wheel.id;
      const existing = ctx.db.wheelAccess
        .where("userId", ctx.auth.userId)
        .all()
        .find((a) => a.wheelId === wheel.id);
      if (!existing) {
        ctx.db.wheelAccess.insert({
          userId: ctx.auth.userId,
          wheelId: wheel.id,
          slug: wheel.slug,
        });
      }
      return wheel.id;
    }),

    updateWheel: mutation(
      (ctx: Ctx, wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }) => {
        const w = ctx.db.wheels.get(wheelId);
        if (!w || w.ownerId !== ctx.auth.userId) return;
        const next: { name?: string; accessLevel?: string } = {};
        if (typeof patch.name === "string") {
          const t = patch.name.trim().slice(0, 80);
          if (t) next.name = t;
        }
        if (patch.accessLevel === "view_and_spin" || patch.accessLevel === "editable") {
          next.accessLevel = patch.accessLevel;
        }
        if (Object.keys(next).length === 0) return;
        ctx.db.wheels.update(wheelId, next);
      }
    ),

    deleteWheel: mutation((ctx: Ctx, wheelId: string) => {
      const w = ctx.db.wheels.get(wheelId);
      if (!w || w.ownerId !== ctx.auth.userId) return;
      for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
        ctx.db.entries.delete(e.id);
      }
      for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
        ctx.db.spinHistory.delete(h.id);
      }
      for (const a of ctx.db.wheelAccess.where("wheelId", wheelId).all()) {
        ctx.db.wheelAccess.delete(a.id);
      }
      ctx.db.wheels.delete(wheelId);
    }),

    addEntries: mutation((ctx: Ctx, wheelId: string, names: string[]) => {
      if (!canEditWheel(ctx, wheelId)) return;
      const existing = ctx.db.entries.where("wheelId", wheelId).all();
      let nextOrder = existing.length;
      for (const raw of names) {
        const n = raw.trim().slice(0, 60);
        if (!n) continue;
        ctx.db.entries.insert({
          wheelId,
          name: n,
          hitCount: padNum(0),
          order: padNum(nextOrder++),
        });
      }
    }),

    removeEntry: mutation((ctx: Ctx, entryId: string) => {
      const e = ctx.db.entries.get(entryId);
      if (!e) return;
      if (!canEditWheel(ctx, e.wheelId as string)) return;
      ctx.db.entries.delete(entryId);
    }),

    shuffleEntries: mutation((ctx: Ctx, wheelId: string) => {
      if (!canEditWheel(ctx, wheelId)) return;
      const rows = ctx.db.entries.where("wheelId", wheelId).all();
      const shuffled = [...rows];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      shuffled.forEach((row, idx) => {
        ctx.db.entries.update(row.id, { order: padNum(idx) });
      });
    }),

    resetHitCounts: mutation((ctx: Ctx, wheelId: string) => {
      if (!isWheelOwner(ctx, wheelId)) return;
      for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
        ctx.db.entries.update(e.id, { hitCount: padNum(0) });
      }
    }),

    clearEntries: mutation((ctx: Ctx, wheelId: string) => {
      if (!isWheelOwner(ctx, wheelId)) return;
      for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
        ctx.db.entries.delete(e.id);
      }
    }),

    recordSpin: mutation((ctx: Ctx, wheelId: string, entryId: string) => {
      const w = ctx.db.wheels.get(wheelId);
      if (!w) return;
      const role = roleFor(ctx, w as unknown as { ownerId: string; accessLevel: string });
      if (role === "none") return;
      const entry = ctx.db.entries.get(entryId);
      if (!entry || entry.wheelId !== wheelId) return;
      const winnerName = entry.name as string;
      const newCount = unpadNum(entry.hitCount as string) + 1;
      ctx.db.entries.update(entryId, { hitCount: padNum(newCount) });
      ctx.db.spinHistory.insert({
        wheelId,
        winnerName,
        entryId,
        timestamp: new Date().toISOString(),
      });
    }),

    undoLastSpin: mutation(
      (ctx: Ctx, wheelId: string): { entryId: string; winnerName: string } | null => {
        if (!isWheelOwner(ctx, wheelId)) return null;
        const last = ctx.db.spinHistory
          .where("wheelId", wheelId)
          .orderBy("timestamp", "desc")
          .limit(1)
          .all();
        if (last.length === 0) return null;
        const row = last[0];
        ctx.db.spinHistory.delete(row.id);
        if (row.entryId) {
          const e = ctx.db.entries.get(row.entryId as string);
          if (e) {
            const newCount = Math.max(0, unpadNum(e.hitCount as string) - 1);
            ctx.db.entries.update(e.id, { hitCount: padNum(newCount) });
          }
        }
        return { entryId: row.entryId as string, winnerName: row.winnerName as string };
      }
    ),

    clearSpinHistory: mutation((ctx: Ctx, wheelId: string) => {
      if (!isWheelOwner(ctx, wheelId)) return;
      for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
        ctx.db.spinHistory.delete(h.id);
      }
    }),
  },
});
