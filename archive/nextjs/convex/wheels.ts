import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { generateSlug } from "./lib/slug";
import { checkWheelAccess } from "./lib/access";

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("wheels")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
  },
});

export const getMyWheels = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    const sessionWheels = await ctx.db
      .query("wheels")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .take(100);

    if (!identity) return sessionWheels;

    const ownedWheels = await ctx.db
      .query("wheels")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", identity.tokenIdentifier))
      .take(100);

    const seen = new Set<string>();
    const combined = [];
    for (const w of [...ownedWheels, ...sessionWheels]) {
      if (!seen.has(w._id)) {
        seen.add(w._id);
        combined.push(w);
      }
    }
    return combined;
  },
});

export const create = mutation({
  args: { name: v.string(), sessionId: v.string() },
  handler: async (ctx, args) => {
    let slug = generateSlug();
    let existing = await ctx.db
      .query("wheels")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    while (existing) {
      slug = generateSlug();
      existing = await ctx.db
        .query("wheels")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
    }

    const identity = await ctx.auth.getUserIdentity();

    await ctx.db.insert("wheels", {
      name: args.name,
      slug,
      ownerId: identity?.tokenIdentifier,
      sessionId: args.sessionId,
      accessLevel: "view_and_spin",
    });

    return slug;
  },
});

export const update = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    name: v.optional(v.string()),
    accessLevel: v.optional(
      v.union(v.literal("view_and_spin"), v.literal("editable"))
    ),
  },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const updates: Record<string, string> = {};
    if (args.name !== undefined) updates.name = args.name;
    if (args.accessLevel !== undefined) updates.accessLevel = args.accessLevel;

    await ctx.db.patch(args.wheelId, updates);
  },
});

export const remove = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    for (const entry of entries) {
      await ctx.db.delete(entry._id);
    }

    const history = await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    for (const h of history) {
      await ctx.db.delete(h._id);
    }

    await ctx.db.delete(args.wheelId);
  },
});

export const getAccessLevel = query({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) return "none" as const;
    return await checkWheelAccess(ctx, wheel, args.sessionId);
  },
});

export const claimWheels = mutation({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Must be signed in to claim wheels");

    const unclaimed = await ctx.db
      .query("wheels")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .take(100);

    let claimed = 0;
    for (const wheel of unclaimed) {
      if (!wheel.ownerId) {
        await ctx.db.patch(wheel._id, {
          ownerId: identity.tokenIdentifier,
        });
        claimed++;
      }
    }
    return claimed;
  },
});
