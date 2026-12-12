import { useQuery } from "convex/react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Inbox,
  Mic,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Text,
  CircleCheck,
} from "lucide-react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { isManager } from "../convex/router";
import BotAvatar from "./BotAvatar";
import {
  continuation,
  priorities,
  stamp,
  type Entry,
  type Folder,
} from "./inboxModel";

interface ReaderProps {
  entry: Entry;
  entries: Entry[];
  folder: Folder;
  select: (id: string) => void;
  changeState: (id: Id<"cards">, restore: boolean) => Promise<void>;
  notify: (message: string) => void;
}

const kinds = {
  done: "Finished",
  blocked: "Blocked",
  needs_decision: "Decision",
  progress: "Progress",
  error: "Error",
};

export default function Reader({
  entry,
  entries,
  folder,
  select,
  changeState,
  notify,
}: ReaderProps) {
  const raw = useQuery(
    api.inbox.readUpdate,
    entry.type === "card" ? { cardId: entry.id } : "skip",
  );
  const index = entries.indexOf(entry);
  const related = entries
    .filter((item) => item.id !== entry.id && item.botName === entry.botName)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 3);
  const text = raw?.text ?? entry.summary;
  const isNote = entry.type === "note";
  const reply = isNote ? entry.acknowledgement : null;
  const extra = continuation(entry.title, text);
  const restore = folder === "Completed";
  const Icon = isNote ? NotebookPen : restore ? CircleCheck : Inbox;
  const priority = isNote
    ? entry.source === "voice"
      ? "Voice"
      : "Text"
    : priorities[entry.bucket];
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied to clipboard");
    } catch {
      notify("Clipboard unavailable. Select the text to copy.");
    }
  }
  return (
    <article className="reader">
      <header className="toolbar">
        <button
          className="icon back"
          aria-label="Back to list"
          onClick={() => select("")}
        >
          <ArrowLeft />
        </button>
        <div className="crumb">
          <Icon />
          {folder}
          <ChevronRight />
          {priority}
        </div>
        <div className="tools">
          <button
            className="icon"
            aria-label="Previous item"
            title="Previous item"
            disabled={index === 0}
            onClick={() => select(entries[index - 1].id)}
          >
            <ChevronUp />
          </button>
          <button
            className="icon"
            aria-label="Next item"
            title="Next item"
            disabled={index === entries.length - 1}
            onClick={() => select(entries[index + 1].id)}
          >
            <ChevronDown />
          </button>
          <span className="divider" />
          <button
            className="icon"
            aria-label="Copy message"
            title="Copy message"
            onClick={() => void copy()}
          >
            <Copy />
          </button>
          {!isNote && (
            <button
              className="primary"
              onClick={() => void changeState(entry.id, restore)}
            >
              {restore ? <RotateCcw /> : <Check />}
              {restore ? "Reopen" : "Done"}
            </button>
          )}
        </div>
      </header>
      <div className="scroll">
        <div className="paper">
          <div className="sender">
            <BotAvatar name={entry.botName} />
            <div>
              <h2>{entry.botName}</h2>
              <time>{stamp(entry.createdAt, true)}</time>
            </div>
            {isNote ? (
              <span className="tag" data-tone={entry.status}>
                {reply
                  ? "Acknowledged"
                  : entry.status === "sent" && !isManager(entry.botName)
                  ? "Simulated"
                  : (entry.status ?? "Note")}
              </span>
            ) : (
              <span className="tag" data-tone={entry.bucket}>
                <i />
                {priority}
              </span>
            )}
          </div>
          <h1>{entry.title}</h1>
          {!isNote && extra && <p className="message">{extra}</p>}
          {isNote && (
            <div className="transcript">
              <h3>
                {entry.source === "voice" ? <Mic /> : <Text />}
                {entry.source === "voice"
                  ? "Voice transcript"
                  : "Original text"}
              </h3>
              <p className="message">{text}</p>
            </div>
          )}
          <div className="explanation">
            <Sparkles />
            <div>
              <h3>{isNote ? "Routing decision" : `Why ${priority}`}</h3>
              <p>{entry.reason}</p>
            </div>
          </div>
          {isNote && entry.status === "failed" && (
            <p className="error">{entry.body.split("\n").pop()}</p>
          )}
          {reply && (
            <section className="transcript">
              <h3>Grok acknowledgement</h3>
              <p className="message">{reply}</p>
            </section>
          )}
          {isNote && entry.status === "sent" && !reply && (
            <p className="delivery">
              {isManager(entry.botName)
                ? `Accepted by ${entry.botName}’s webhook. Check its chat for the acknowledgement.`
                : "Demo assignment only. No external request was sent."}
            </p>
          )}
          {related.length > 0 && (
            <section className="related">
              <h3>More from {entry.botName}</h3>
              {related.map((item) => (
                <button key={item.id} onClick={() => select(item.id)}>
                  <i data-tone={item.type === "card" ? item.bucket : "notes"} />
                  <span className="truncate">{item.title}</span>
                  <time>{stamp(item.createdAt)}</time>
                  <ChevronRight />
                </button>
              ))}
            </section>
          )}
          {raw && (
            <details>
              <summary>Original update</summary>
              <p className="message">
                <strong>{kinds[raw.kind]} · </strong>
                {raw.text}
              </p>
            </details>
          )}
        </div>
      </div>
    </article>
  );
}
