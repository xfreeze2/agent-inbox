import { internalMutation } from "./_generated/server";
import { triageUpdate, type UpdateKind } from "./triage";

const bots = [
  {
    name: "Research Bot",
    description: "Looks up competitors, pricing, and sources, then writes a short brief.",
    skills: ["research", "competitor", "pricing", "market", "summary", "sources"],
    status: "busy" as const,
  },
  {
    name: "Coding Bot",
    description: "Fixes bugs, ships code, and watches deploys.",
    skills: ["code", "bug", "deploy", "api", "database", "fix"],
    status: "blocked" as const,
  },
  {
    name: "Social Media Bot",
    description: "Writes posts for X, LinkedIn, and launch day.",
    skills: ["tweet", "post", "linkedin", "launch", "social", "caption"],
    status: "idle" as const,
  },
  {
    name: "Email Bot",
    description: "Drafts replies, newsletters, and follow-ups.",
    skills: ["email", "inbox", "reply", "newsletter", "follow-up"],
    status: "idle" as const,
  },
  {
    name: "Design Bot",
    description: "Makes mockups, logos, and landing-page layouts.",
    skills: ["design", "mockup", "logo", "figma", "landing page"],
    status: "idle" as const,
  },
  {
    name: "Finance Bot",
    description: "Tracks invoices, expenses, and simple budgets.",
    skills: ["invoice", "budget", "expense", "payment", "revenue"],
    status: "blocked" as const,
  },
];

const updates: { bot: string; kind: UpdateKind; text: string }[] = [
  {
    bot: "Coding Bot",
    kind: "blocked",
    text: "I am blocked: the deploy failed and I need the database password reset.",
  },
  {
    bot: "Coding Bot",
    kind: "blocked",
    text: "The payments page is down in production. I cannot ship until you confirm we should roll back.",
  },
  {
    bot: "Email Bot",
    kind: "blocked",
    text: "I am blocked sending the investor update. The mailing list export failed.",
  },
  {
    bot: "Finance Bot",
    kind: "blocked",
    text: "The client invoice payment failed because the card was declined.",
  },
  {
    bot: "Design Bot",
    kind: "blocked",
    text: "The landing page is blocked. I need the final headline from you before I can export.",
  },
  {
    bot: "Social Media Bot",
    kind: "progress",
    text: "The launch tweet is urgent. The posting window closes in about an hour.",
  },
  {
    bot: "Research Bot",
    kind: "blocked",
    text: "I am blocked on the competitor pricing page. Their login wall stopped the scrape.",
  },
  {
    bot: "Finance Bot",
    kind: "error",
    text: "The monthly close script hit an error on the tax line and stopped.",
  },
  {
    bot: "Research Bot",
    kind: "needs_decision",
    text: "Please decide which 5 competitors belong in tomorrow's brief.",
  },
  {
    bot: "Design Bot",
    kind: "needs_decision",
    text: "Two homepage layouts are ready. I need you to approve one today.",
  },
  {
    bot: "Social Media Bot",
    kind: "needs_decision",
    text: "Please review the launch thread before I schedule it.",
  },
  {
    bot: "Email Bot",
    kind: "needs_decision",
    text: "Should the newsletter go Thursday or Friday? I need you to decide.",
  },
  {
    bot: "Coding Bot",
    kind: "needs_decision",
    text: "The auth pull request is ready for you to review.",
  },
  {
    bot: "Finance Bot",
    kind: "needs_decision",
    text: "Please approve the $240 design-tool renewal before it renews tonight.",
  },
  {
    bot: "Design Bot",
    kind: "needs_decision",
    text: "Quick question: should the logo stay green or switch to black?",
  },
  {
    bot: "Email Bot",
    kind: "needs_decision",
    text: "A partnership email came in. Do you want me to reply yes or ask for a later call?",
  },
  {
    bot: "Research Bot",
    kind: "progress",
    text: "I am gathering pricing pages. This can wait until next week.",
  },
  {
    bot: "Coding Bot",
    kind: "progress",
    text: "I started refactoring the settings page. No deadline on this one.",
  },
  {
    bot: "Social Media Bot",
    kind: "progress",
    text: "Idea: a short post series for next week about how the inbox works.",
  },
  {
    bot: "Design Bot",
    kind: "progress",
    text: "The extra icon set can wait until later.",
  },
  {
    bot: "Finance Bot",
    kind: "progress",
    text: "Draft budget for next month is started. Fine to look at next week.",
  },
  {
    bot: "Email Bot",
    kind: "progress",
    text: "Idea for a welcome email sequence. No rush.",
  },
  {
    bot: "Research Bot",
    kind: "progress",
    text: "Market notes are half written. I will finish them next week.",
  },
  {
    bot: "Coding Bot",
    kind: "done",
    text: "Fixed the signup bug and shipped it.",
  },
  {
    bot: "Social Media Bot",
    kind: "done",
    text: "Posted yesterday's teaser. It is done.",
  },
  {
    bot: "Research Bot",
    kind: "done",
    text: "Finished the three-source brief and saved it.",
  },
  {
    bot: "Email Bot",
    kind: "done",
    text: "Sent the Monday digest. Finished.",
  },
  {
    bot: "Design Bot",
    kind: "done",
    text: "Exported the social images. Shipped.",
  },
  {
    bot: "Finance Bot",
    kind: "done",
    text: "Logged last week's expenses. Done.",
  },
  {
    bot: "Coding Bot",
    kind: "done",
    text: "The notes feature tests passed and it shipped.",
  },
];

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    for (const table of ["cards", "notes", "tasks", "updates", "bots"] as const) {
      const rows = await ctx.db.query(table).collect();
      for (const row of rows) {
        await ctx.db.delete(table, row._id);
      }
    }

    const idsByName = new Map<string, Awaited<ReturnType<typeof ctx.db.insert<"bots">>>>();

    for (const bot of bots) {
      const id = await ctx.db.insert("bots", {
        ...bot,
        lastSeenAt: now,
      });
      idsByName.set(bot.name, id);
    }

    const bucketCounts = { now: 0, today: 0, week: 0, fyi: 0 };

    for (let i = 0; i < updates.length; i++) {
      const update = updates[i];
      const botId = idsByName.get(update.bot);
      if (!botId) throw new Error(`Missing bot ${update.bot}`);

      const receivedAt = now - (updates.length - i) * 60 * 60 * 1000;
      const updateId = await ctx.db.insert("updates", {
        botId,
        raw: update.text,
        kind: update.kind,
        receivedAt,
      });

      const card = triageUpdate(update.kind, update.text);
      bucketCounts[card.bucket] += 1;
      await ctx.db.insert("cards", {
        updateId,
        botId,
        title: card.title,
        summary: card.summary,
        bucket: card.bucket,
        score: card.score,
        reason: card.reason,
        actionNeeded: card.actionNeeded,
        state: "open",
        createdAt: receivedAt,
      });
    }

    return {
      bots: bots.length,
      updates: updates.length,
      cards: updates.length,
      buckets: bucketCounts,
    };
  },
});
