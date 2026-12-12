import type { Id } from "./_generated/dataModel";

export const MANAGER_NAME = "Agent Bot Manager";

export function isManager(name: string) {
  return name === MANAGER_NAME || name === "Test Bot";
}

// The phone shortcut sends voice. Plain JSON text still requires an explicit address.
export function managerBrief(source: "voice" | "text", transcript: string) {
  const address =
    /^\s*(?:hey[,\s]+)?(?:agent\s+bot\s+manager|test\s*bot)(?=$|[\s,.:!?—–-])[\s,.:!?—–-]*/i;
  const match = address.exec(transcript);
  if (match) return transcript.slice(match[0].length).trim();
  return source === "voice" ? transcript.trim() : null;
}

export type BotRosterEntry = {
  _id: Id<"bots">;
  name: string;
  skills: string[];
};

export type RouteResult =
  | {
      kind: "routed";
      botId: Id<"bots">;
      botName: string;
      reason: string;
    }
  | {
      kind: "ambiguous";
      reason: string;
      options: string[];
    };

function scoreBot(transcript: string, skills: string[]) {
  const lower = transcript.toLowerCase();
  let score = 0;
  for (const skill of skills) {
    if (lower.includes(skill.toLowerCase())) {
      score += 1;
    }
  }
  return score;
}

export function titleFromTranscript(transcript: string) {
  const sentence = transcript.split(/[.!?]/)[0]?.trim() || transcript.trim();
  if (sentence.length <= 72) return sentence;
  return `${sentence.slice(0, 69).trimEnd()}...`;
}

export function routeTranscript(
  transcript: string,
  bots: BotRosterEntry[],
): RouteResult {
  const candidates = bots.filter((bot) => !isManager(bot.name));
  const scored = candidates
    .map((bot) => ({
      bot,
      score: scoreBot(transcript, bot.skills),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      kind: "ambiguous",
      reason: "No bot skills matched your request.",
      options: candidates.slice(0, 2).map((b) => b.name),
    };
  }

  const topScore = scored[0].score;
  const tied = scored.filter((entry) => entry.score === topScore);

  if (tied.length > 1) {
    return {
      kind: "ambiguous",
      reason: `Tied between ${tied.map((t) => t.bot.name).join(" and ")}.`,
      options: tied.slice(0, 2).map((t) => t.bot.name),
    };
  }

  const winner = tied[0].bot;
  const matches = winner.skills.filter((skill) =>
    transcript.toLowerCase().includes(skill.toLowerCase()),
  );
  const reason =
    matches.length > 0
      ? `Matched skills: ${matches.slice(0, 3).join(", ")}.`
      : "Best match from the bot roster.";

  return {
    kind: "routed",
    botId: winner._id,
    botName: winner.name,
    reason,
  };
}
