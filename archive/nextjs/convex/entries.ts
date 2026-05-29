// convex/entries.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { checkWheelAccess } from "./lib/access";

export const getByWheel = query({
  args: { wheelId: v.id("wheels") },
  handler: async (ctx, args) => {
    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    return entries.sort((a, b) => a.order - b.order);
  },
});

async function requireEditAccess(
  ctx: Parameters<typeof checkWheelAccess>[0],
  wheelId: Parameters<typeof checkWheelAccess>[1]["_id"],
  sessionId: string
) {
  const wheel = await ctx.db.get(wheelId);
  if (!wheel) throw new Error("Wheel not found");
  const access = await checkWheelAccess(ctx, wheel, sessionId);
  if (access === "viewer" || access === "none") {
    throw new Error("Not authorized to edit");
  }
  return wheel;
}

export const add = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    names: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const existing = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    let maxOrder = existing.reduce((max, e) => Math.max(max, e.order), -1);

    const ids = [];
    for (const name of args.names) {
      maxOrder++;
      const id = await ctx.db.insert("entries", {
        wheelId: args.wheelId,
        name,
        hitCount: 0,
        order: maxOrder,
      });
      ids.push(id);
    }
    return ids;
  },
});

export const remove = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    entryId: v.id("entries"),
  },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);
    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.wheelId !== args.wheelId) {
      throw new Error("Entry not found");
    }
    await ctx.db.delete(args.entryId);
  },
});

export const shuffle = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    const indices = entries.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    for (let i = 0; i < entries.length; i++) {
      await ctx.db.patch(entries[i]._id, { order: indices[i] });
    }
  },
});

export const resetHitCounts = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const entry of entries) {
      if (entry.hitCount !== 0) {
        await ctx.db.patch(entry._id, { hitCount: 0 });
      }
    }
  },
});

export const clear = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const entry of entries) {
      await ctx.db.delete(entry._id);
    }
  },
});
