// convex/spinHistory.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { checkWheelAccess } from "./lib/access";

export const getByWheel = query({
  args: { wheelId: v.id("wheels") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .order("desc")
      .take(50);
  },
});

export const recordSpin = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    entryId: v.id("entries"),
  },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access === "none") throw new Error("Not authorized");

    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.wheelId !== args.wheelId) {
      throw new Error("Entry not found on this wheel");
    }

    await ctx.db.patch(args.entryId, { hitCount: entry.hitCount + 1 });

    await ctx.db.insert("spinHistory", {
      wheelId: args.wheelId,
      winnerName: entry.name,
      entryId: args.entryId,
      timestamp: Date.now(),
    });
  },
});

export const undoSpin = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const latest = await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .order("desc")
      .take(1);

    if (latest.length === 0) return null;

    const record = latest[0];
    if (record.entryId) {
      const entry = await ctx.db.get(record.entryId);
      if (entry && entry.hitCount > 0) {
        await ctx.db.patch(record.entryId, { hitCount: entry.hitCount - 1 });
      }
    }

    await ctx.db.delete(record._id);

    return { winnerName: record.winnerName, entryId: record.entryId ?? null };
  },
});

export const clear = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const history = await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const h of history) {
      await ctx.db.delete(h._id);
    }
  },
});
