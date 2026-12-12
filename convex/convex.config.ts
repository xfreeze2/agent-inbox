import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    INGEST_SECRET: v.optional(v.string()),
    ELEVENLABS_API_KEY: v.optional(v.string()),
    TEST_BOT_SENDER_KEY: v.optional(v.string()),
    TEST_BOT_WEBHOOK_URL: v.optional(v.string()),
  },
});
