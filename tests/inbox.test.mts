import assert from "node:assert/strict";
import test from "node:test";
import type { Id } from "../convex/_generated/dataModel";
import { managerBrief, routeTranscript } from "../convex/router.ts";
import { triageUpdate } from "../convex/triage.ts";
import { cardEntry, matches, noteEntry, preview } from "../src/inboxModel.ts";

const roster = [
  { _id: "research" as Id<"bots">, name: "Research Bot", skills: ["research"] },
  { _id: "social" as Id<"bots">, name: "Social Media Bot", skills: ["tweet"] },
  { _id: "test" as Id<"bots">, name: "Test Bot", skills: ["demo"] },
];

test("triage sorts by urgency, including a blocked request for review", () => {
  assert.equal(triageUpdate("blocked", "Please review").bucket, "now");
  assert.equal(triageUpdate("needs_decision", "Pick one").bucket, "today");
  assert.equal(triageUpdate("progress", "Idea for later").bucket, "week");
  assert.equal(triageUpdate("done", "Shipped").bucket, "fyi");
});

test("all voice requests go to the manager even with no skill, a match or a tie", () => {
  for (const request of [
    "Hey, plan a trip to Vietnam for five people.",
    "Research AI news",
    "Research a tweet",
    "Ask Test Bot about this.",
  ]) {
    assert.equal(managerBrief("voice", request), request);
  }
});

test("the manager name and legacy address are optional for voice", () => {
  assert.equal(managerBrief("voice", "Hey, Agent Bot Manager, plan a trip."), "plan a trip.");
  assert.equal(managerBrief("voice", "Test bot, plan a trip."), "plan a trip.");
  assert.equal(managerBrief("voice", "Agent Bot Manager!"), "");
  assert.equal(managerBrief("voice", "   "), "");
});

test("plain text still requires an explicit address for real delivery", () => {
  assert.equal(managerBrief("text", "Test Bot, check this."), "check this.");
  assert.equal(managerBrief("text", "Agent Bot Manager: check this."), "check this.");
  assert.equal(managerBrief("text", "Research the Test Bot demo"), null);
  assert.equal(managerBrief("text", "Agent Bot Managers meeting"), null);
  assert.equal(managerBrief("text", "Plan a trip to Vietnam."), null);
  assert.equal(routeTranscript("demo", roster).kind, "ambiguous");
  assert.equal(routeTranscript("research a tweet", roster).kind, "ambiguous");
  const result = routeTranscript("Research AI news", roster);
  assert.equal(result.kind, "routed");
  assert.equal(result.botName, "Research Bot");
});

test("inbox preview avoids repeating the title and search includes the bot", () => {
  const item = cardEntry({
    ...triageUpdate("blocked", "Release blocked. Please confirm the date."),
    id: "sample" as Id<"cards">,
    createdAt: 1,
    botName: "Coding Bot",
  });
  assert.equal(preview(item), "Please confirm the date.");
  assert.ok(matches(item, "CODING"));
  assert.ok(matches(item, "confirm"));
  assert.ok(!matches(item, "invoice"));
});

test("Notepad distinguishes an accepted webhook from a demo assignment", () => {
  const note = {
    id: "note" as Id<"notes">,
    updatedAt: 1,
    source: "voice" as const,
    status: "sent" as const,
    title: "Hello",
    body: "Hello",
    acknowledgement: null,
    transcript: "Test Bot, hello",
    reason: "Direct address",
  };
  assert.match(
    preview(noteEntry({ ...note, botName: "Test Bot" })),
    /Sent to Test Bot/,
  );
  assert.equal(
    preview(noteEntry({ ...note, botName: "Agent Bot Manager" })),
    "Voice · Sent to Agent Bot Manager",
  );
  assert.match(
    preview(noteEntry({ ...note, botName: "Email Bot" })),
    /Simulated/,
  );
  const acknowledged = noteEntry({
    ...note,
    botName: "Test Bot",
    acknowledgement: "Request received. No work started.",
  });
  assert.equal(preview(acknowledged), "Voice · Acknowledged");
  assert.ok(matches(acknowledged, "no work started"));
  assert.equal(acknowledged.summary, note.transcript);
});
