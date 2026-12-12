import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Id } from "../convex/_generated/dataModel";
import { MANAGER_NAME } from "../convex/router";
import { triageUpdate, type UpdateKind } from "../convex/triage";
import App from "./App";
import Reader, { type ReaderProps } from "./Reader";
import type { Note } from "./inboxModel";
import "./index.css";

const samples: [string, UpdateKind, string][] = [
  [
    "Design Bot",
    "blocked",
    "The landing page is blocked. I need the final headline from you before I can export.",
  ],
  [
    "Coding Bot",
    "blocked",
    "The release is blocked. Please confirm whether we should roll back the checkout change.",
  ],
  [
    "Finance Bot",
    "needs_decision",
    "Please approve the $240 design-tool renewal. The subscription renews tomorrow.",
  ],
  [
    "Design Bot",
    "needs_decision",
    "Two homepage layouts are ready. Should I lead with the product or the customer story?",
  ],
  [
    "Social Media Bot",
    "needs_decision",
    "Please review the launch announcement. I drafted two versions for Friday.",
  ],
  [
    "Design Bot",
    "needs_decision",
    "Which logo should we use? The black version is easier to read on light backgrounds.",
  ],
  [
    "Research Bot",
    "progress",
    "Market notes are halfway done. I’ll compare pricing for the final two products next week.",
  ],
  [
    "Email Bot",
    "progress",
    "The welcome series is taking shape. I’ll finish the last two drafts next week.",
  ],
  [
    "Design Bot",
    "progress",
    "The extra icons can wait until later. The core set is ready.",
  ],
  [
    "Design Bot",
    "done",
    "Exported the social images. The square and portrait versions are in the launch folder.",
  ],
  ["Coding Bot", "done", "The signup fix shipped. All browser tests passed."],
  [
    "Research Bot",
    "done",
    "Finished the audience brief. I grouped the findings by customer segment.",
  ],
  [
    "Email Bot",
    "done",
    "Sent the Monday digest. All five updates are included.",
  ],
];

const now = Date.now();
const cards = samples.map(([botName, kind, text], index) => ({
  ...triageUpdate(kind, text),
  id: `sample-${index}` as Id<"cards">,
  botName,
  createdAt: now - (index + 1) * 12 * 60_000,
  raw: { kind, text },
}));
const roster = [
  ...new Set([...cards.map((card) => card.botName), MANAGER_NAME]),
];
const notes: Note[] = [
  {
    id: "sample-trip" as Id<"notes">,
    botName: MANAGER_NAME,
    title: "Plan a trip to Vietnam for five people",
    source: "voice",
    transcript: "Plan a trip to Vietnam for five people.",
    reason: "Voice requests go directly to Agent Bot Manager.",
    status: "sent",
    acknowledgement:
      "I received your request for a five-person itinerary. No bookings have been made.",
    updatedAt: now - 5 * 60_000,
    body: "",
  },
  {
    id: "sample-launch" as Id<"notes">,
    botName: "Social Media Bot",
    title: "Draft a launch tweet",
    source: "text",
    transcript: "Draft a launch tweet for our new mobile app.",
    reason: "Matched skills: launch, tweet.",
    status: "sent",
    acknowledgement: null,
    updatedAt: now - 65 * 60_000,
    body: "",
  },
];

function DemoReader(props: ReaderProps) {
  const card = cards.find(({ id }) => id === props.entry.id);
  return <Reader {...props} raw={card?.raw} />;
}

export function Demo() {
  const [completed, setCompleted] = useState(
    () => new Set(cards.slice(-2).map(({ id }) => id)),
  );
  return (
    <App
      connection="demo"
      roster={roster}
      notes={notes}
      open={cards.filter(({ id }) => !completed.has(id))}
      done={cards.filter(({ id }) => completed.has(id))}
      Reader={DemoReader}
      setCompleted={(id, done) => {
        setCompleted((previous) => {
          const next = new Set(previous);
          if (done) next.add(id);
          else next.delete(id);
          return next;
        });
      }}
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
