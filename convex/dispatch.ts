"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import { MANAGER_NAME } from "./router";
import { taskSource } from "./schema";

export const submit = internalAction({
  args: { source: taskSource, transcript: v.string() },
  returns: v.object({ status: v.number(), message: v.string() }),
  handler: async (ctx, args): Promise<{ status: number; message: string }> => {
    const task = await ctx.runMutation(internal.capture.process, args);
    if (task.kind !== "webhook") {
      return {
        status: task.kind === "empty" ? 400 : 200,
        message: task.message,
      };
    }

    const { taskId, title, brief } = task;
    const key = env.TEST_BOT_SENDER_KEY?.trim();
    const receiver = env.TEST_BOT_WEBHOOK_URL?.trim();
    let error: string | null = null;
    if (!key) {
      error = `${MANAGER_NAME} has no sender key configured.`;
    } else if (!receiver || !/^https:\/\/api2\.cursor\.sh\/automations\/webhook\/[a-f0-9-]+$/i.test(receiver)) {
      error = `Check the ${MANAGER_NAME} webhook URL in Convex.`;
    } else {
      // Do not retry: a timeout could still mean the routine started.
      try {
        const response = await fetch(receiver, {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(15_000),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({ taskId, title, brief }),
        });
        if (!response.ok) {
          error = `${MANAGER_NAME} rejected the request (HTTP ${response.status}).`;
        }
      } catch {
        error = `Delivery unconfirmed. Check ${MANAGER_NAME}’s chat before retrying.`;
      }
    }

    await ctx.runMutation(internal.capture.finishDelivery, { taskId, error });
    if (error) return { status: key ? 502 : 503, message: error };
    return { status: 200, message: `Sent to ${MANAGER_NAME}: ${title}` };
  },
});
