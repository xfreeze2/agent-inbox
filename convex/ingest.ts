import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { isManager, MANAGER_NAME } from "./router";
import { cardBucket, updateKind } from "./schema";
import { triageUpdate } from "./triage";

export const acknowledge = internalMutation({
  args: { taskId: v.id("tasks"), text: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { taskId, text }) => {
    const reply = text.trim();
    if (!reply || reply.length > 10000) throw new Error("Invalid reply");
    const task = await ctx.db.get("tasks", taskId);
    if (!task?.botId || !task.noteId || task.status !== "sent") {
      throw new Error("Expected a sent task with a linked note");
    }
    const bot = await ctx.db.get("bots", task.botId);
    const note = await ctx.db.get("notes", task.noteId);
    if (!bot || !isManager(bot.name) || note?.taskId !== taskId) {
      throw new Error("Task does not match the receiver and note");
    }
    if (note.acknowledgement === reply) return false;
    if (note.acknowledgement) throw new Error("Already acknowledged");

    // Receipt confirms delivery only. Leave the task's execution status alone.
    const now = Date.now();
    const updateId = await ctx.db.insert("updates", {
      botId: task.botId,
      taskId,
      raw: reply,
      kind: "progress",
      receivedAt: now,
    });
    await ctx.db.insert("cards", {
      botId: task.botId,
      taskId,
      updateId,
      title: `Acknowledged: ${task.title}`,
      summary: "Grok received the request. Work has not started.",
      reason: "This confirms receipt only, not completion.",
      bucket: "fyi",
      score: 10,
      state: "open",
      createdAt: now,
    });
    await ctx.db.patch("notes", task.noteId, {
      acknowledgement: reply,
      updatedAt: now,
    });
    return true;
  },
});

export const save = internalMutation({
  args: { botName: v.string(), kind: updateKind, text: v.string() },
  returns: cardBucket,
  handler: async (ctx, { botName: sender, kind, text }) => {
    const botName = isManager(sender) ? MANAGER_NAME : sender;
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
