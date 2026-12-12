import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";

type Tab = "inbox" | "notepad";

const SECTION_META = [
  {
    bucket: "now",
    label: "Now",
    hint: "Needs you immediately",
  },
  {
    bucket: "today",
    label: "Today",
    hint: "A decision or a review",
  },
  {
    bucket: "week",
    label: "This week",
    hint: "No deadline pressure",
  },
  {
    bucket: "fyi",
    label: "FYI",
    hint: "Finished. No action.",
  },
] as const;

export default function App() {
  const [tab, setTab] = useState<Tab>("inbox");

  return (
    <div className="min-h-screen bg-[#f4f1ea] text-[#1c1917]">
      <header className="sticky top-0 z-10 border-b border-[#e4dfd4] bg-[#f4f1ea]/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3">
          <div className="text-sm font-semibold tracking-tight">Bot Inbox</div>
          <nav className="flex rounded-full bg-[#e7e2d6] p-1 text-sm">
            <TabButton active={tab === "inbox"} onClick={() => setTab("inbox")}>
              Inbox
            </TabButton>
            <TabButton
              active={tab === "notepad"}
              onClick={() => setTab("notepad")}
            >
              Notepad
            </TabButton>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        {tab === "inbox" ? <Inbox /> : <Notepad />}
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 ${
        active ? "bg-white font-medium shadow-sm" : "text-[#57534e]"
      }`}
    >
      {children}
    </button>
  );
}

function Inbox() {
  const sections = useQuery(api.inbox.listOpen);
  const [fyiOpen, setFyiOpen] = useState(false);

  if (sections === undefined) {
    return <p className="text-sm text-[#78716c]">Loading inbox…</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {SECTION_META.map((meta) => {
        const section = sections.find((item) => item.bucket === meta.bucket);
        const cards = section?.cards ?? [];
        const collapsed = meta.bucket === "fyi" && !fyiOpen;
        return (
          <section key={meta.bucket}>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{meta.label}</h2>
                <p className="text-sm text-[#78716c]">{meta.hint}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm tabular-nums text-[#78716c]">
                  {cards.length}
                </span>
                {meta.bucket === "fyi" && (
                  <button
                    type="button"
                    onClick={() => setFyiOpen((open) => !open)}
                    className="rounded-full border border-[#d6d0c4] px-3 py-1 text-sm"
                  >
                    {fyiOpen ? "Hide" : "Show"}
                  </button>
                )}
              </div>
            </div>
            {collapsed ? null : cards.length === 0 ? (
              <p className="text-sm text-[#78716c]">Nothing here.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {cards.map((card) => (
                  <CardItem key={card.id} card={card} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function CardItem({
  card,
}: {
  card: {
    id: Id<"cards">;
    botName: string;
    title: string;
    summary: string;
    reason: string;
  };
}) {
  const markDone = useMutation(api.inbox.markDone);

  return (
    <li className="rounded-2xl border border-[#e4dfd4] bg-white p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-[#78716c]">
        {card.botName}
      </div>
      <h3 className="mt-1 text-base font-semibold leading-snug">{card.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#44403c]">
        {card.summary}
      </p>
      <p className="mt-2 text-sm text-[#78716c]">{card.reason}</p>
      <div className="mt-3">
        <button
          type="button"
          onClick={() => {
            void markDone({ cardId: card.id });
          }}
          className="rounded-full bg-[#1c1917] px-3 py-1.5 text-sm text-white"
        >
          Done
        </button>
      </div>
    </li>
  );
}

function Notepad() {
  const notes = useQuery(api.notes.list);

  if (notes === undefined) {
    return <p className="text-sm text-[#78716c]">Loading notes…</p>;
  }

  if (notes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#d6d0c4] bg-white p-6">
        <h2 className="text-lg font-semibold">Notepad</h2>
        <p className="mt-2 text-sm leading-6 text-[#57534e]">
          Notes show up here after you send a job to a bot. Nothing has been sent
          yet.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {notes.map((note) => (
        <li
          key={note.id}
          className="rounded-2xl border border-[#e4dfd4] bg-white p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold leading-snug">{note.title}</h3>
            {note.status ? (
              <span className="shrink-0 rounded-full bg-[#e7e2d6] px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-[#57534e]">
                {note.status}
              </span>
            ) : null}
          </div>
          {note.botName ? (
            <p className="mt-1 text-xs font-medium uppercase tracking-wide text-[#78716c]">
              {note.botName}
            </p>
          ) : null}
          <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6 text-[#44403c]">
            {note.body}
          </pre>
        </li>
      ))}
    </ul>
  );
}
