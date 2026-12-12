import { v } from "convex/values";
import type { QueryCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";

const buckets = ["now", "today", "week", "fyi"] as const;

async function sectionsFor(ctx: QueryCtx, state: "open" | "done") {
  const bots = await ctx.db.query("bots").collect();
  const names = new Map(bots.map((bot) => [bot._id, bot.name]));

  const sections = [];
  for (const bucket of buckets) {
    const cards = await ctx.db
      .query("cards")
      .withIndex("by_state_bucket_score", (q) =>
        q.eq("state", state).eq("bucket", bucket),
      )
      .order("desc")
      .collect();
    sections.push({
      bucket,
      cards: cards.map((card) => ({
        id: card._id,
        bucket,
        createdAt: card.createdAt,
        botName: names.get(card.botId) ?? "Unknown bot",
        title: card.title,
        summary: card.summary,
        reason: card.reason,
      })),
    });
  }
  return sections;
}

export const listOpen = query({
  args: {},
  handler: (ctx) => sectionsFor(ctx, "open"),
});

export const listDone = query({
  args: {},
  handler: (ctx) => sectionsFor(ctx, "done"),
});

export const roster = query({
  args: {},
  handler: async (ctx) => {
    const bots = await ctx.db.query("bots").collect();
    return bots.map(({ name }) => name);
  },
});

export const readUpdate = query({
  args: { cardId: v.id("cards") },
  handler: async (ctx, { cardId }) => {
    const card = await ctx.db.get("cards", cardId);
    if (!card) return null;
    const update = await ctx.db.get("updates", card.updateId);
    return update ? { text: update.raw, kind: update.kind } : null;
  },
});

export const reopen = mutation({
  args: { cardId: v.id("cards") },
  handler: async (ctx, { cardId }) => {
    const card = await ctx.db.get("cards", cardId);
    if (card?.state === "done")
      await ctx.db.patch("cards", cardId, { state: "open" });
  },
});

export const markDone = mutation({
  args: { cardId: v.id("cards") },
  handler: async (ctx, args) => {
    const card = await ctx.db.get("cards", args.cardId);
    if (!card || card.state === "done") return;
    await ctx.db.patch("cards", args.cardId, { state: "done" });
  },
});
