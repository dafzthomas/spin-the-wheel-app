import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  wheels: defineTable({
    name: v.string(),
    slug: v.string(),
    ownerId: v.optional(v.string()),
    sessionId: v.string(),
    accessLevel: v.union(v.literal("view_and_spin"), v.literal("editable")),
  })
    .index("by_slug", ["slug"])
    .index("by_sessionId", ["sessionId"])
    .index("by_ownerId", ["ownerId"]),

  entries: defineTable({
    wheelId: v.id("wheels"),
    name: v.string(),
    hitCount: v.number(),
    order: v.number(),
  }).index("by_wheelId", ["wheelId"]),

  spinHistory: defineTable({
    wheelId: v.id("wheels"),
    winnerName: v.string(),
    entryId: v.optional(v.id("entries")),
    timestamp: v.number(),
  }).index("by_wheelId", ["wheelId"]),
});
