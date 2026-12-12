import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { cardBucket, updateKind } from "./schema";
import { triageUpdate } from "./triage";

export const save = internalMutation({
  args: { botName: v.string(), kind: updateKind, text: v.string() },
  returns: cardBucket,
  handler: async (ctx, { botName, kind, text }) => {
    const receivedAt = Date.now();
    const bot = await ctx.db
      .query("bots")
      .withIndex("by_name", (q) => q.eq("name", botName))
      .unique();

    const status =
      kind === "blocked" || kind === "error"
        ? "blocked"
        : kind === "done"
          ? "idle"
          : "busy";
    let botId;
    if (bot) {
      botId = bot._id;
      await ctx.db.patch("bots", botId, { status, lastSeenAt: receivedAt });
    } else {
      botId = await ctx.db.insert("bots", {
        name: botName,
        description: "",
        skills: [],
        status,
        lastSeenAt: receivedAt,
      });
    }

    const updateId = await ctx.db.insert("updates", {
      botId,
      raw: text,
      kind,
      receivedAt,
    });
    const card = triageUpdate(kind, text);
    await ctx.db.insert("cards", {
      ...card,
      botId,
      updateId,
      state: "open",
      createdAt: receivedAt,
    });
    return card.bucket;
  },
});
