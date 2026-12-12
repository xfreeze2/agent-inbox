# Bot Inbox — build plan (Grokathon)

Working name: **Bot Inbox**. One screen that tells you what needs you *now*, and one button that turns a spoken idea into a job on the right bot.

Put this file in the repo root. Grok Build and Cursor should read it before every task.

## 0. The 2-hour prototype (do this today; everything else in this file is "after")

Cuts that make 2 hours realistic:
- **Web app, not a native app.** Next.js or Vite + Convex, opened on the iPhone in Safari and added to the Home Screen. No Xcode, no App Store, no Expo dev build.
- **Action Button = an Apple Shortcut**, no Swift. Shortcut steps: *Record Audio* → *Get Contents of URL* (POST the recording to Convex `/capture`) → *Show Notification* with the reply. Settings → Action Button → Shortcut → pick it.
- **Fake bots first, one real bot last.** Seed 5–6 bots and ~30 updates so the inbox looks real. Wire one real Grok Bot only if the 15-minute test in section 3 passes.
- **Exa and ElevenLabs voice replies are optional.** ElevenLabs is used for speech-to-text only.
- **No re-scoring cron, no auth, no snooze, no Bots edit screen.**

| Time | Person A (backend) | Person B (app) | Person C (bots + demo) |
|---|---|---|---|
| 0:00–0:15 | `npx create convex`, schema, env vars | Create web app, connect Convex | Run the 3 checks in section 3 |
| 0:15–0:45 | `/ingest` + triage (rules first, then the AI brain if you have one) → cards | Inbox page: 4 buckets, live list | Write seed data (bots + updates) |
| 0:45–1:15 | `/capture`: ElevenLabs speech-to-text → router → task + note | Notepad page | Build the Shortcut, set the Action Button |
| 1:15–1:40 | Send task to a real bot's webhook (if check passed) | Mark card done; polish | Make a real bot POST back to `/ingest` |
| 1:40–2:00 | **Freeze code.** Run the demo end to end 3 times, fix only what breaks | | Rehearse the 90-second demo (section 8) |

If you're behind at 1:15: skip the real-bot wiring and demo with seeded bots plus one live `curl` to `/ingest` standing in for a bot.

## 1. What we are building

Two loops around one database:

1. **Bots → you (triage).** Every bot posts its updates to our backend. An LLM turns each update into a card with a priority bucket: **Now**, **Today**, **This week**, **FYI/Done**. You read one ranked list instead of hundreds of chats.
2. **You → bots (dispatch).** Press the iPhone Action Button, talk. The app transcribes, works out the task, picks the best bot, sends it the job, and writes a note in the notepad. When the bot reports back, the note updates.

## 2. Stack

| Piece | Tool | Job |
|---|---|---|
| Backend, database, realtime | **Convex** | Tables, HTTP endpoints for bots, scheduled jobs, live queries to the app |
| Voice in | **ElevenLabs** Scribe (speech-to-text) | Transcribe the Action Button recording |
| Voice out (stretch) | **ElevenLabs** TTS / Agents | Spoken morning brief, talk-back confirmation |
| Research | **Exa** | Enrich a spoken idea with context before it goes to a bot |
| Workers | **Grok Bot** | The agents that do the work and report back |
| Triage + routing brain | See "The brain" below | Classify updates, pick a bot. Lives in one file, `convex/llm.ts` |
| App | Expo (React Native) + one small Swift App Intent | iPhone app with Action Button entry |
| Building | Grok Build + Grok Bot (+ Cursor) | All code |

### The brain (what sorts updates and picks the bot)

Use the first option that works; `convex/llm.ts` hides which one it is:
1. **An LLM API you have credits for.** If "MaxTy" is MiniMax, its chat API is the brain. If you have Grok API credits (`api.x.ai/v1`), use that.
2. **A Grok Bot as the dispatcher.** One bot gets the update or the transcript plus the bot roster, and replies with JSON (bucket, reason, chosen bot). Only works if check 1 and check 2 in section 3 pass.
3. **Rules, no AI (always build this, as the fallback):**
   - Bucket by keywords and update kind: `blocked`, `failed`, `error`, `urgent`, `asap` → **Now**; `review`, `approve`, `decide`, `question` → **Today**; `idea`, `later`, `next week` → **This week**; `done`, `finished`, `shipped` → **FYI**.
   - Route by matching words in the transcript against each bot's `skills` list; the most matches wins, a tie becomes a "Which bot?" card.
   This takes about 20 minutes and guarantees the demo works even if no AI model is available.

## 3. Verify in the first 30 minutes (these decide the design)

1. **Can a bot talk to our app?** Open https://webhook.site, copy your unique URL. Tell a Grok Bot: "Send an HTTP POST to <that URL> with the JSON {"test": "hello"}". If a request shows up on webhook.site → yes, use path A below. If the bot says it can't → path B.
2. **Can our app give a bot a job?** In the Grok Bot desktop app, open a routine and look for a webhook trigger (it shows a POST URL and a secret header). Copy them and send a test with `curl`. If the routine runs → yes. A 200 reply means "accepted", not "finished". (Docs to read if the hackathon bots use the Agent SDK instead: docs.grok.com → Agent SDK → Webhooks & custom channels; that covers both directions.)
3. **Does our ElevenLabs key transcribe?** Record a 10-second voice memo and send it to ElevenLabs speech-to-text with `curl`. Text comes back → yes.

Path A (preferred): each bot gets a standing instruction — "when you finish, get blocked, or need a decision, POST this JSON to `<convex>/ingest`".
Path B (fallback): bots post to a channel we can read, or we poll; worst case, a `seed` script replays realistic updates for the demo.

## 4. Data model (Convex `schema.ts`)

```ts
bots:     { name, description, skills: string[], webhookUrl, webhookSecret,
            status: "idle"|"busy"|"blocked", lastSeenAt }
updates:  { botId, taskId?, raw: string, kind: "done"|"blocked"|"needs_decision"|"progress"|"error",
            receivedAt }
cards:    { updateId, botId, taskId?, title, summary, bucket: "now"|"today"|"week"|"fyi",
            score: number, reason: string, actionNeeded?: string, dueAt?,
            state: "open"|"snoozed"|"done", createdAt }
tasks:    { source: "voice"|"text", transcript, title, brief, botId,
            routingReason, status: "queued"|"sent"|"running"|"done"|"failed",
            noteId, createdAt }
notes:    { taskId?, title, body, updatedAt }   // the notepad
```

Indexes: `cards` by `state+bucket+score`, `updates` by `botId+receivedAt`, `tasks` by `status`.

## 5. Backend functions (Convex)

**`POST /ingest`** (httpAction, shared-secret header)
Body: `{ botId, taskId?, kind, text }` → insert `updates` → schedule `triage.run(updateId)`.

**`triage.run`** (action)
- Input to LLM: the update, the bot's description, the linked task if any, the last 5 cards from this bot.
- Output (strict JSON): `title, summary (≤2 lines), bucket, score 0–100, reason, actionNeeded`.
- Rules in the prompt:
  - **Now** — a bot is blocked on you, something failed, or a deadline is under ~2 hours.
  - **Today** — needs your review or decision, not blocking other work.
  - **This week** — a follow-up or idea with no deadline pressure.
  - **FYI** — finished, no action. Collapsed by default.
- Dedupe: if the same bot + task already has an open card, update it instead of adding one.
- Mark the linked `task` done/failed and append the result to its note.

**`POST /capture`** (httpAction) — audio file or text from the phone
1. Audio → ElevenLabs Scribe → transcript.
2. LLM extracts `{ title, brief, needsResearch }`.
3. If `needsResearch`: Exa search, attach top 3–5 sources to the brief.
4. **Router**: LLM gets the bot roster (`name, description, skills, status`) and returns `{ botId, reason, confidence }`. Under 0.6 confidence → make a **Now** card "Which bot should take this?" with the top two options instead of guessing.
5. Insert `task` + `note`, POST the brief to the bot's webhook, set status `sent`.
6. Return `{ title, botName }` so the phone can confirm.

**Crons**
- Every 15 min: re-score open cards (things get more urgent as `dueAt` approaches; a bot silent for too long on a sent task becomes a **Now** card).
- 8:00 daily (stretch): build a brief, ElevenLabs TTS reads it.

## 6. iPhone app

Screens (Expo Router):
1. **Inbox** — four sections (Now / Today / This week / FYI). Card shows bot, title, two-line summary, the *reason* for its bucket, and the action needed. Swipe: done / snooze. Tap: raw update and thread.
2. **Capture** — big mic, live waveform, then "Sent to *Research Bot*: <title>".
3. **Notepad** — one note per dispatched idea: what you said, which bot got it and why, status, result.
4. **Bots** — roster with status; edit description/skills (this is what the router reads).

All lists are Convex live queries, so cards appear while you watch.

### Action Button — three levels, build in this order

- **Level 0 (10 minutes, no code, always works):** a Shortcut — *Dictate Text* → *Get Contents of URL* (POST to `/capture` with the text) → *Show Notification* with the reply. Assign the Shortcut to the Action Button. This is the demo safety net.
- **Level 1 (target):** a Swift `AppIntent` in the main app target (not an extension) with `openAppWhenRun = true` that deep-links to the Capture screen with recording already started. Set Action Button → Shortcut → this app's "Capture idea" action. Recording must start with the app in the foreground; starting the mic from the background or lock screen is unreliable, so do not attempt it.
- **Level 2 (stretch):** ElevenLabs conversational agent on the Capture screen, so it can ask one clarifying question and speak the confirmation.

Expo needs a dev build (`expo prebuild`) for the Swift intent; Expo Go will not do. If native setup eats more than an hour, stay on Level 0.

## 7. Build order

Each step ends with something you can see working.

1. **Convex project + schema + seed** — `seed` inserts 6 bots and 40 realistic updates.
2. **`/ingest` + triage** — curl an update, watch a card appear with a bucket and reason.
3. **Inbox screen** — live list, swipe actions. *The first half of the demo now works.*
4. **`/capture` with text only + router + notepad** — curl a sentence, see the task, the chosen bot, the note.
5. **Level 0 Shortcut on the Action Button** — speak, get the notification.
6. **Real Grok Bot wired both ways** — one bot at least: webhook in, POST to `/ingest` out. *The loop is closed.*
7. **Audio capture + ElevenLabs Scribe**, Capture screen.
8. **Exa enrichment.**
9. **Level 1 App Intent**, then polish, then stretch items.

Split for two or three people: one on Convex (steps 1, 2, 4), one on the app (3, 5, 7, 9), one on bots and prompts (6, 8, seed data, demo script).

## 8. Demo script (90 seconds)

1. Show the pain: a wall of bot chats.
2. Open Bot Inbox: "three things need me now" — read the reasons aloud.
3. A bot posts live → a card slides into **Now**.
4. Press the Action Button, speak an idea.
5. "Sent to Research Bot" → the note appears → the bot's result lands back in the inbox.

## 9. Rules for the coding agents

- TypeScript everywhere except the one Swift intent file.
- All LLM calls go through `convex/llm.ts` with a JSON schema and one retry on a parse failure.
- All secrets in Convex environment variables; nothing in the app bundle.
- Every HTTP endpoint checks a shared secret header.
- Do not add auth, teams, or settings screens. Single user.
- Finish and demo each step in section 7 before starting the next.

## 10. Environment variables

`LLM_API_KEY` + `LLM_BASE_URL` + `LLM_MODEL` (whichever brain from section 2; leave empty to use the rules), `ELEVENLABS_API_KEY`, `EXA_API_KEY`, `INGEST_SECRET`, plus one webhook URL + secret per bot (stored in the `bots` table).
