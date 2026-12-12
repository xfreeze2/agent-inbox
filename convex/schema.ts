import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const botStatus = v.union(
  v.literal("idle"),
  v.literal("busy"),
  v.literal("blocked"),
);

export const updateKind = v.union(
  v.literal("done"),
  v.literal("blocked"),
  v.literal("needs_decision"),
  v.literal("progress"),
  v.literal("error"),
);

export const cardBucket = v.union(
  v.literal("now"),
  v.literal("today"),
  v.literal("week"),
  v.literal("fyi"),
);

export const cardState = v.union(
  v.literal("open"),
  v.literal("snoozed"),
  v.literal("done"),
);

export const taskSource = v.union(v.literal("voice"), v.literal("text"));

export const taskStatus = v.union(
  v.literal("queued"),
  v.literal("sent"),
  v.literal("running"),
  v.literal("done"),
  v.literal("failed"),
);

export default defineSchema({
  bots: defineTable({
    name: v.string(),
    description: v.string(),
    skills: v.array(v.string()),
    webhookUrl: v.optional(v.string()),
    webhookSecret: v.optional(v.string()),
    status: botStatus,
    lastSeenAt: v.number(),
  }).index("by_name", ["name"]),

  updates: defineTable({
    botId: v.id("bots"),
    taskId: v.optional(v.id("tasks")),
    raw: v.string(),
    kind: updateKind,
    receivedAt: v.number(),
  }).index("by_bot_received", ["botId", "receivedAt"]),

  cards: defineTable({
    updateId: v.id("updates"),
    botId: v.id("bots"),
    taskId: v.optional(v.id("tasks")),
    title: v.string(),
    summary: v.string(),
    bucket: cardBucket,
    score: v.number(),
    reason: v.string(),
    actionNeeded: v.optional(v.string()),
    dueAt: v.optional(v.number()),
    state: cardState,
    createdAt: v.number(),
  }).index("by_state_bucket_score", ["state", "bucket", "score"]),

  tasks: defineTable({
    source: taskSource,
    transcript: v.string(),
    title: v.string(),
    brief: v.string(),
    botId: v.optional(v.id("bots")),
    routingReason: v.string(),
    status: taskStatus,
    noteId: v.optional(v.id("notes")),
    createdAt: v.number(),
  }).index("by_status", ["status"]),

  notes: defineTable({
    taskId: v.optional(v.id("tasks")),
    title: v.string(),
    body: v.string(),
    acknowledgement: v.optional(v.string()),
    updatedAt: v.number(),
  }),
});
