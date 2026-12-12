import { useEffect, useRef, useState, type ComponentType } from "react";
import {
  AudioLines,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Inbox,
  ListFilter,
  Menu,
  Mic,
  NotebookPen,
  Search,
  X,
} from "lucide-react";
import type { Id } from "../convex/_generated/dataModel";
import { MANAGER_NAME } from "../convex/router";
import BotAvatar from "./BotAvatar";
import type { ReaderProps } from "./Reader";
import {
  cardEntry,
  matches,
  noteEntry,
  preview,
  priorities,
  stamp,
  type Card,
  type Folder,
  type Note,
} from "./inboxModel";

const folders = { Inbox, Notepad: NotebookPen, Completed: CircleCheck };

interface AppProps {
  open?: Card[];
  done?: Card[];
  notes?: Note[];
  roster?: string[];
  connection: "online" | "connecting" | "demo";
  setCompleted: (id: Id<"cards">, completed: boolean) => Promise<void> | void;
  Reader: ComponentType<ReaderProps>;
}

export default function App({
  open,
  done,
  notes,
  roster,
  connection,
  setCompleted,
  Reader,
}: AppProps) {
  const [folder, setFolder] = useState<Folder>("Inbox");
  const [bot, setBot] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [closed, setClosed] = useState<string[]>(["fyi"]);
  const [selected, setSelected] = useState("");
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undo?: Id<"cards">;
  } | null>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const demo = connection === "demo";
  const current = folder === "Completed" ? done : open;
  const entries =
    folder === "Notepad" ? notes?.map(noteEntry) : current?.map(cardEntry);
  const counts = {
    Inbox: open?.length,
    Notepad: notes?.length,
    Completed: done?.length,
  };
  const filtered = (entries ?? []).filter(
    (entry) =>
      (!bot || entry.botName === bot) &&
      matches(entry, search) &&
      (!filter ||
        (entry.type === "card" ? entry.bucket : entry.source) === filter),
  );
  const groups =
    folder === "Notepad"
      ? [{ key: "notes", label: "Recent captures", items: filtered }]
      : Object.entries(priorities)
          .map(([key, label]) => ({
            key,
            label,
            items: filtered.filter(
              (item) => item.type === "card" && item.bucket === key,
            ),
          }))
          .filter(
            (group) => group.items.length || (!filter && !search && !bot),
          );
  const collapsed = (key: string) =>
    !filter && !search && !bot && closed.includes(key);
  const visible = groups.flatMap((group) =>
    collapsed(group.key) ? [] : group.items,
  );
  const active = visible.find((item) => item.id === selected) ?? visible[0];

  function navigate(next: Folder, name = "") {
    setFolder(next);
    setBot(name);
    setSearch("");
    setFilter("");
    setSelected("");
    setMenu(false);
    setClosed(next === "Inbox" ? ["fyi"] : []);
    list.current?.scrollTo(0, 0);
  }

  async function changeState(cardId: Id<"cards">, restore: boolean) {
    try {
      await setCompleted(cardId, !restore);
      setSelected("");
      setToast(
        restore
          ? { message: "Moved to Inbox" }
          : { message: "Marked as done", undo: cardId },
      );
    } catch {
      setToast({ message: "Couldn’t save. Try again." });
    }
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (help.current?.open) return;
      if (event.key === "Escape") {
        setMenu(false);
        setSelected("");
      }
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setMenu(false);
        setSelected("");
        requestAnimationFrame(() => searchBox.current?.focus());
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);

  return (
    <div
      className={`workspace ${menu ? "menu-open" : ""} ${selected && active ? "reading" : ""}`}
    >
      {menu && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside>
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}bot.svg`} alt="" />
          Agent Inbox
          <button
            className="icon menu-toggle"
            aria-label="Close menu"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <nav aria-label="Folders">
          {(Object.keys(folders) as Folder[]).map((name) => {
            const Icon = folders[name];
            return (
              <button
                key={name}
                aria-current={folder === name ? "page" : undefined}
                onClick={() => navigate(name)}
              >
                <Icon />
                {name}
                <span className="count">{counts[name]}</span>
              </button>
            );
          })}
        </nav>
        <div className="bots-label">
          Agents <span>{roster?.length}</span>
        </div>
        <nav className="bots" aria-label="Filter by agent">
          {roster?.map((name) => {
            const count = entries?.filter(
              (item) => item.botName === name,
            ).length;
            return (
              <button
                key={name}
                aria-pressed={name === bot}
                onClick={() => navigate(folder, name === bot ? "" : name)}
              >
                <BotAvatar name={name} />
                <span className="truncate" title={name}>
                  {name}
                </span>
                <span className="count">{count || ""}</span>
              </button>
            );
          })}
        </nav>
        <footer>
          <button
            className="voice"
            onClick={() => {
              setMenu(false);
              help.current?.showModal();
            }}
          >
            <AudioLines />
            Voice shortcut
            <ChevronRight />
          </button>
          <div className="sync" role="status">
            <i className={connection === "online" ? "online" : ""} />
            {demo
              ? "Sample data"
              : connection === "online"
                ? "Live sync"
                : "Connecting…"}
          </div>
        </footer>
      </aside>
      <main className="feed">
        <header>
          <div className="feed-title">
            <button
              className="icon menu-toggle"
              aria-label="Open menu"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <h1>{folder}</h1>
            {demo && (
              <span
                className="demo-label"
                title="Sample data only. Reload to reset."
              >
                Demo
              </span>
            )}
            <label className={`filter ${filter ? "applied" : ""}`}>
              <ListFilter />
              {filter
                ? (priorities[filter as keyof typeof priorities] ?? filter)
                : "Filter"}
              <select
                aria-label="Filter entries"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setSelected("");
                }}
              >
                <option value="">
                  All {folder === "Notepad" ? "sources" : "priorities"}
                </option>
                {Object.entries(
                  folder === "Notepad"
                    ? { voice: "Voice", text: "Text" }
                    : priorities,
                ).map(([key, value]) => (
                  <option value={key} key={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="search">
            <Search />
            <input
              ref={searchBox}
              aria-label={`Search ${folder}`}
              placeholder={`Search ${folder.toLowerCase()}…`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSelected("");
              }}
            />
            {search ? (
              <button aria-label="Clear search" onClick={() => setSearch("")}>
                <X />
              </button>
            ) : (
              <kbd>⌘ K</kbd>
            )}
          </div>
          {bot && (
            <button className="chip" onClick={() => setBot("")}>
              {bot}
              <X size={14} />
            </button>
          )}
        </header>
        <div className="scroll" ref={list}>
          {!entries ? (
            <p className="empty">Loading…</p>
          ) : !filtered.length ? (
            <div className="empty">
              <CheckCheck />
              {entries.length ? "No matches" : `Nothing in ${folder} yet`}
              {(bot || search || filter) && (
                <button onClick={() => navigate(folder)}>Clear filters</button>
              )}
            </div>
          ) : (
            groups.map(({ key, label, items }) => (
              <section key={key}>
                <button
                  className="group"
                  data-tone={key}
                  disabled={!!(search || filter || bot)}
                  aria-expanded={!collapsed(key)}
                  onClick={() =>
                    setClosed((prev) =>
                      prev.includes(key)
                        ? prev.filter((k) => k !== key)
                        : [...prev, key],
                    )
                  }
                >
                  <i />
                  {label}
                  <span>{items.length}</span>
                  {collapsed(key) ? <ChevronRight /> : <ChevronDown />}
                </button>
                {!collapsed(key) &&
                  items.map((item) => (
                    <button
                      key={item.id}
                      className="entry"
                      aria-current={item === active}
                      onClick={() => setSelected(item.id)}
                    >
                      <BotAvatar name={item.botName} />
                      <span className="entry-copy">
                        <span className="meta">
                          <span className="truncate">{item.botName}</span>
                          {item.type === "note" && item.source === "voice" && (
                            <Mic />
                          )}
                          <time>{stamp(item.createdAt)}</time>
                        </span>
                        <strong>{item.title}</strong>
                        <span className="preview truncate">
                          {preview(item)}
                        </span>
                      </span>
                    </button>
                  ))}
              </section>
            ))
          )}
        </div>
      </main>
      {active ? (
        <Reader
          key={active.id}
          entry={active}
          entries={visible}
          folder={folder}
          select={(id) => {
            setSelected(id);
            if (id)
              requestAnimationFrame(() =>
                list.current
                  ?.querySelector('[aria-current="true"]')
                  ?.scrollIntoView({ block: "nearest" }),
              );
          }}
          changeState={changeState}
          notify={(message) => setToast({ message })}
        />
      ) : (
        <div className="empty placeholder">
          <Inbox />
          {entries ? "Select an item to read" : "Connecting to Agent Inbox…"}
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast.message}
          {toast.undo && (
            <button onClick={() => void changeState(toast.undo!, true)}>
              Undo
            </button>
          )}
        </div>
      )}
      <dialog className="guide" ref={help}>
        <button
          className="icon"
          aria-label="Close"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <AudioLines size={32} />
        <h2>{demo ? "Voice shortcut demo" : "Voice shortcut"}</h2>
        <p>
          {demo
            ? "This demo uses sample notes. No audio is recorded and no requests are sent."
            : "Hold your iPhone Action Button, speak, then tap to stop. No agent name needed."}
        </p>
        <blockquote>“Plan a trip to Vietnam for five people.”</blockquote>
        <p>
          {demo ? "In the live app, " : ""}ElevenLabs transcribes your audio.
          Voice requests go directly to {MANAGER_NAME} for acknowledgement.
          Check Notepad for the transcript and delivery status.
        </p>
        <button
          className="primary"
          onClick={() => {
            help.current?.close();
            navigate("Notepad");
          }}
        >
          Open Notepad
        </button>
      </dialog>
    </div>
  );
}
