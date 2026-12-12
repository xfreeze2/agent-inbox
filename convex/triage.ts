export type UpdateKind =
  | "done"
  | "blocked"
  | "needs_decision"
  | "progress"
  | "error";

export type Bucket = "now" | "today" | "week" | "fyi";

export type TriageResult = {
  title: string;
  summary: string;
  bucket: Bucket;
  score: number;
  reason: string;
  actionNeeded?: string;
};

const NOW_WORDS = ["blocked", "failed", "error", "urgent", "asap"];
const TODAY_WORDS = ["review", "approve", "decide", "question"];
const WEEK_WORDS = ["idea", "later", "next week"];
const FYI_WORDS = ["done", "finished", "shipped"];

function findWord(text: string, words: string[]) {
  const lower = text.toLowerCase();
  return words.find((word) => lower.includes(word));
}

function titleFrom(text: string) {
  const sentence = text.split(/[.!?]/)[0]?.trim() || text.trim();
  if (sentence.length <= 80) return sentence;
  return `${sentence.slice(0, 77).trimEnd()}...`;
}

function summaryFrom(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 160) return clean;
  return `${clean.slice(0, 157).trimEnd()}...`;
}

export function triageUpdate(kind: UpdateKind, text: string): TriageResult {
  const nowWord = findWord(text, NOW_WORDS);
  const todayWord = findWord(text, TODAY_WORDS);
  const weekWord = findWord(text, WEEK_WORDS);
  const fyiWord = findWord(text, FYI_WORDS);

  let bucket: Bucket = "week";
  let score = 40;
  let reason = "Progress update with no deadline. Fine for this week.";
  let actionNeeded: string | undefined = "Look when you have time";

  if (kind === "error" || kind === "blocked") {
    bucket = "now";
    score = kind === "error" ? 95 : 90;
    reason =
      kind === "error"
        ? "Something failed and needs you now."
        : "This bot is blocked and waiting on you.";
    actionNeeded = "Unblock this bot";
  } else if (nowWord) {
    bucket = "now";
    score = 85;
    reason = `Looks urgent because it says "${nowWord}".`;
    actionNeeded = "Unblock this bot";
  } else if (kind === "needs_decision") {
    bucket = "today";
    score = 65;
    reason = "Needs your review or a decision today.";
    actionNeeded = "Review and decide";
  } else if (todayWord) {
    bucket = "today";
    score = 60;
    reason = `Needs a decision because it says "${todayWord}".`;
    actionNeeded = "Review and decide";
  } else if (weekWord) {
    bucket = "week";
    score = 35;
    reason = `No deadline pressure ("${weekWord}").`;
    actionNeeded = "Look when you have time";
  } else if (kind === "done" || fyiWord) {
    bucket = "fyi";
    score = 10;
    reason = "Finished. No action needed.";
    actionNeeded = undefined;
  }

  return {
    title: titleFrom(text),
    summary: summaryFrom(text),
    bucket,
    score,
    reason,
    actionNeeded,
  };
}
