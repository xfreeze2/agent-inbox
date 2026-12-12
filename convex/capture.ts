import { v } from "convex/values";
import { internalMutation, type MutationCtx } from "./_generated/server";
import {
  MANAGER_NAME,
  managerBrief,
  routeTranscript,
  titleFromTranscript,
} from "./router";
import { triageUpdate } from "./triage";
import { taskSource } from "./schema";

function noteBody(
  transcript: string,
  botName: string | null,
  reason: string,
  status: string,
) {
  return [
    `You said: "${transcript}"`,
    `Bot: ${botName ?? "(needs your pick)"}`,
    `Why: ${reason}`,
    `Status: ${status}`,
  ].join("\n");
}

async function ensureManager(ctx: MutationCtx) {
  const byName = (name: string) =>
    ctx.db.query("bots").withIndex("by_name", (q) => q.eq("name", name)).unique();
  const manager = await byName(MANAGER_NAME);
  if (manager) return manager._id;

  // Rename in place so earlier tasks, notes and acknowledgements stay linked.
  const legacy = await byName("Test Bot");
  if (legacy) {
    await ctx.db.patch("bots", legacy._id, { name: MANAGER_NAME });
    return legacy._id;
  }
  return ctx.db.insert("bots", {
    name: MANAGER_NAME,
    description: "Receives voice requests through the Grok Bot routine.",
    skills: [],
    status: "idle",
    lastSeenAt: Date.now(),
  });
}

export const initializeManager = internalMutation({
  args: {},
  returns: v.id("bots"),
  handler: ensureManager,
});

export const process = internalMutation({
  args: {
    source: taskSource,
    transcript: v.string(),
  },
  handler: async (ctx, { source, transcript }) => {
    const now = Date.now();
    const brief = managerBrief(source, transcript);
    if (brief === "") {
      return {
        kind: "empty" as const,
        message: "Please say what you want Agent Bot Manager to do.",
      };
    }
    const title = titleFromTranscript(brief ?? transcript);
    const bots = brief === null ? await ctx.db.query("bots").collect() : [];
    const route = brief === null
      ? routeTranscript(transcript, bots)
      : {
          kind: "routed" as const,
          botId: await ensureManager(ctx),
          botName: MANAGER_NAME,
          reason: source === "voice"
            ? `All voice requests go directly to ${MANAGER_NAME}.`
            : `You addressed ${MANAGER_NAME} directly.`,
        };

    if (route.kind === "routed") {
      const status = brief === null ? "sent" : "queued";
      const noteId = await ctx.db.insert("notes", {
        title,
        body: noteBody(transcript, route.botName, route.reason, status),
        updatedAt: now,
      });
      const taskId = await ctx.db.insert("tasks", {
        source,
        transcript,
        title,
        brief: brief ?? transcript,
        botId: route.botId,
        routingReason: route.reason,
        status,
        noteId,
        createdAt: now,
      });
      await ctx.db.patch("notes", noteId, { taskId });
      if (brief !== null) {
        return { kind: "webhook" as const, taskId, title, brief };
      }
      await ctx.db.patch("bots", route.botId, {
        status: "busy",
        lastSeenAt: now,
      });

      return {
        kind: "routed" as const,
        message: `Sent to ${route.botName}: ${title}`,
        botName: route.botName,
        title,
        taskId,
      };
    }

    const routingReason = `${route.reason} Top options: ${route.options.join(" or ")}.`;
    const noteId = await ctx.db.insert("notes", {
      title: "Which bot should take this?",
      body: noteBody(transcript, null, routingReason, "queued"),
      updatedAt: now,
    });
    const taskId = await ctx.db.insert("tasks", {
      source,
      transcript,
      title,
      brief: transcript,
      routingReason,
      status: "queued",
      noteId,
      createdAt: now,
    });
    await ctx.db.patch("notes", noteId, { taskId });

    const anchorBot = bots.find((b) => b.name === route.options[0]) ?? bots[0];
    if (anchorBot) {
      const cardText = `Which bot should take this? "${transcript}" — ${routingReason}`;
      const updateId = await ctx.db.insert("updates", {
        botId: anchorBot._id,
        taskId,
        raw: cardText,
        kind: "needs_decision",
        receivedAt: now,
      });
      const card = triageUpdate("needs_decision", cardText);
      await ctx.db.insert("cards", {
        ...card,
        title: "Which bot should take this?",
        summary: transcript,
        bucket: "now",
        score: 88,
        reason: route.reason,
        actionNeeded: `Pick: ${route.options.join(" or ")}`,
        botId: anchorBot._id,
        updateId,
        taskId,
        state: "open",
        createdAt: now,
      });
    }

    return {
      kind: "ambiguous" as const,
      message: `Need your pick: ${route.options.join(" or ")}?`,
      title,
      taskId,
    };
  },
});

export const finishDelivery = internalMutation({
  args: { taskId: v.id("tasks"), error: v.union(v.string(), v.null()) },
  handler: async (ctx, { taskId, error }) => {
    const task = await ctx.db.get("tasks", taskId);
    if (!task?.noteId || !task.botId || task.status !== "queued") return;

    const status = error === null ? "sent" : "failed";
    const body = noteBody(
      task.transcript,
      MANAGER_NAME,
      task.routingReason,
      status,
    );
    const now = Date.now();
    await ctx.db.patch("tasks", taskId, { status });
    await ctx.db.patch("notes", task.noteId, {
      body: error ? `${body}\n${error}` : body,
      updatedAt: now,
    });
    if (error === null) {
      await ctx.db.patch("bots", task.botId, { lastSeenAt: now });
    }
  },
});
