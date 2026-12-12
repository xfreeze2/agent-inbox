import { query } from "./_generated/server";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const [notes, bots, tasks] = await Promise.all([
      ctx.db.query("notes").collect(),
      ctx.db.query("bots").collect(),
      ctx.db.query("tasks").collect(),
    ]);

    const botNames = new Map(bots.map((bot) => [bot._id, bot.name]));
    const tasksById = new Map(tasks.map((task) => [task._id, task]));

    return notes
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((note) => {
        const task = note.taskId ? tasksById.get(note.taskId) : undefined;
        return {
          id: note._id,
          title: note.title,
          body: note.body,
          acknowledgement: note.acknowledgement ?? null,
          updatedAt: note.updatedAt,
          source: task?.source ?? null,
          transcript: task?.transcript ?? null,
          reason: task?.routingReason ?? null,
          botName: task?.botId ? (botNames.get(task.botId) ?? null) : null,
          status: task?.status ?? null,
        };
      });
  },
});