import type { FunctionReturnType } from "convex/server";
import type { api } from "../convex/_generated/api";
import { isManager } from "../convex/router.ts";

export type Folder = "Inbox" | "Notepad" | "Completed";
export type Card = FunctionReturnType<
  typeof api.inbox.listOpen
>[number]["cards"][number];
export type Note = FunctionReturnType<typeof api.notes.list>[number];
export type Entry =
  | (Card & { type: "card" })
  | (Note & {
      type: "note";
      createdAt: number;
      botName: string;
      summary: string;
    });

export const priorities = {
  now: "Now",
  today: "Today",
  week: "This week",
  fyi: "FYI",
} as const;

export function cardEntry(card: Card): Entry {
  return { ...card, type: "card" };
}

export function noteEntry(note: Note): Entry {
  return {
    ...note,
    type: "note",
    botName: note.botName ?? "Unassigned",
    summary: note.transcript ?? note.body,
    createdAt: note.updatedAt,
  };
}

export function matches(entry: Entry, search: string) {
  const reply = entry.type === "note" ? entry.acknowledgement : null;
  return [entry.title, entry.summary, entry.reason, entry.botName, reply]
    .join(" ")
    .toLowerCase()
    .includes(search.trim().toLowerCase());
}

export function continuation(title: string, text: string) {
  return text.startsWith(title)
    ? text.slice(title.length).replace(/^[.!?]\s*/, "")
    : text;
}

export function preview(entry: Entry) {
  if (entry.type === "card") {
    return continuation(entry.title, entry.summary) || entry.reason;
  }
  const source = entry.source === "voice" ? "Voice" : "Text";
  if (entry.acknowledgement) return `${source} · Acknowledged`;
  if (entry.status === "sent") {
    return `${source} · ${isManager(entry.botName) ? `Sent to ${entry.botName}` : "Simulated assignment"}`;
  }
  return `${source} · ${entry.status ?? "Note"}`;
}

const shortDate = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
});
const time = new Intl.DateTimeFormat("en", {
  hour: "numeric",
  minute: "2-digit",
});

export function stamp(value: number, full = false) {
  const date = new Date(value);
  const today = date.toDateString() === new Date().toDateString();
  if (full)
    return `${today ? "Today" : shortDate.format(date)} at ${time.format(date)}`;
  return today ? time.format(date) : shortDate.format(date);
}
