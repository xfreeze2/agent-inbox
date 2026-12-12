import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  ConvexProvider,
  ConvexReactClient,
  useConvexConnectionState,
  useMutation,
  useQuery,
} from "convex/react";
import { api } from "../convex/_generated/api";
import "./index.css";
import App from "./App.tsx";
import Reader, { type ReaderProps } from "./Reader";

function LiveReader(props: ReaderProps) {
  const { entry } = props;
  const raw = useQuery(
    api.inbox.readUpdate,
    entry.type === "card" ? { cardId: entry.id } : "skip",
  );
  return <Reader {...props} raw={raw} />;
}

export function LiveInbox() {
  const { isWebSocketConnected } = useConvexConnectionState();
  const open = useQuery(api.inbox.listOpen);
  const done = useQuery(api.inbox.listDone);
  const roster = useQuery(api.inbox.roster);
  const notes = useQuery(api.notes.list);
  const markDone = useMutation(api.inbox.markDone);
  const reopen = useMutation(api.inbox.reopen);
  return (
    <App
      open={open?.flatMap((section) => section.cards)}
      done={done?.flatMap((section) => section.cards)}
      roster={roster}
      notes={notes}
      connection={isWebSocketConnected ? "online" : "connecting"}
      setCompleted={async (cardId, completed) => {
        if (completed) await markDone({ cardId });
        else await reopen({ cardId });
      }}
      Reader={LiveReader}
    />
  );
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexProvider client={convex}>
      <LiveInbox />
    </ConvexProvider>
  </StrictMode>,
);
