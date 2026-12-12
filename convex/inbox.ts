import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const buckets = ["now", "today", "week", "fyi"] as const;

export const listOpen = query({
  args: {},
  handler: async (ctx) => {
    const bots = await ctx.db.query("bots").collect();
    const names = new Map(bots.map((bot) => [bot._id, bot.name]));

    const sections = [];
    for (const bucket of buckets) {
      const cards = await ctx.db
        .query("cards")
        .withIndex("by_state_bucket_score", (q) =>
          q.eq("state", "open").eq("bucket", bucket),
        )
        .order("desc")
        .collect();
      sections.push({
        bucket,
        cards: cards.map((card) => ({
          id: card._id,
          botName: names.get(card.botId) ?? "Unknown bot",
          title: card.title,
          summary: card.summary,
          reason: card.reason,
        })),
      });
    }
    return sections;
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
