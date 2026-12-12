# Agent Inbox

A live priority inbox for agent updates and a voice-to-task shortcut. React, Vite, TypeScript, Convex, ElevenLabs Scribe and Grok Bot.

[Try the interactive demo](https://xfreeze2.github.io/agent-inbox/) — sample data only. Search, filter by agent, mark an update Done, and reopen it from Completed. Reload to reset. The public build has no live database connection and cannot send requests.

## Mac app

On a Mac with the Swift command line tools, run `npm ci`, set `VITE_CONVEX_URL` in `.env.local`, then run `npm run build:mac`. Unzip `dist/Agent Inbox.zip` and move `Agent Inbox.app` into your Applications folder. The app bundles the interface and connects directly to Convex, so no local server is needed.

## Live walkthrough (requires a configured backend and iPhone shortcut)

1. Open Inbox. Review Now, Today, This week and FYI. Mark a sample card Done.
2. Open Notepad. Hold the iPhone Action Button and say “Plan a trip to Vietnam for five people.” Tap to stop. No agent name is needed.
3. Check the new note and the acknowledgement in Agent Bot Manager’s chat. Sent means accepted, not completed. The current routine acknowledges only. Other bots are simulated.

## Presentation

[Slide deck (PDF)](presentation/Agent-Inbox.pdf) · [PowerPoint](presentation/Agent-Inbox.pptx) · [Presenter guide](presentation/Agent-Inbox-Presenter-Guide.pdf)

The slides describe an earlier build. Voice requests now go directly to Agent Bot Manager without the “Test Bot” prefix. The repository is now public.

## Verify the GitHub version

In a fresh checkout, run `npm ci` then `npm run check` with Node 22.12+. This checks TypeScript, lint, routing, priority rules, interface logic and the production build. It needs no tokens and sends no webhooks. These are local checks.

Run `npm run build:demo` to generate the standalone public demo. Publish only `dist/demo/` to GitHub Pages, never the live app in `dist/web/`.

For a live check, connect the frontend below. Search for a bot, open a sample card, click **Done**, then **Completed → Reopen** to restore it. In Notepad check the voice transcript and confirm any real delivery separately in Agent Bot Manager’s chat.

## Frontend teammate

Use Node 22.12+:

```sh
git clone https://github.com/xfreeze2/agent-inbox.git
cd agent-inbox
git switch -c ui/teammate
npm ci
```

Ask the owner for just the `VITE_CONVEX_URL` line (the `.convex.cloud` address). Put it in `.env.local` at the repo root. Run `npx vite` to use the same data without deploying backend changes. Do not reseed the shared project.

Keep the Convex provider in `src/main.tsx`. Edit `src/` and `public/`. Use `useQuery(api.inbox.listOpen)`, `useMutation(api.inbox.markDone)` with `{ cardId }` and `useQuery(api.notes.list)` as in `src/App.tsx`. Run `npm run lint` and `npm run build`, then `git push -u origin ui/teammate` and open a pull request against `main`.

## Independent setup

Run `npm ci` and `npm run dev`, then choose a new Convex project. On an empty deployment only, run `npx convex run seed:run` in a second terminal. **This resets all five tables, including notes.**

Set server variables in the Convex dashboard, never in client code:

- `INGEST_SECRET`: private random shared secret for both POST routes.
- `ELEVENLABS_API_KEY`: requires Speech to Text permission.
- `TEST_BOT_WEBHOOK_URL` and `TEST_BOT_SENDER_KEY`: existing configuration for Agent Bot Manager. All new voice requests forward `{ taskId, title, brief }` to the routine after transcription. JSON text still uses local skill matching unless addressed to “Agent Bot Manager” or the legacy “Test Bot”. Earlier queued requests are not resent.

On the `.convex.site` domain, send `x-secret` with `POST /ingest` (JSON `{ "botName": "Coding Bot", "kind": "blocked", "text": "Release needs approval." }`) or `POST /capture` (JSON `{ "text": "Research competitor pricing" }` or raw audio).

Apple Shortcuts: Record Audio (Immediately / On Tap) → Get Contents of URL (`POST /capture`, headers `x-secret` and `Content-Type: audio/mp4`, File = Recorded Audio) → Show Notification (Contents of URL). Assign in Settings → Action Button.

The live app is a single-user prototype. Browser queries and card actions have no login. Use demo data only. GitHub Pages hosts a separate, sample-only version. `PLAN.md` includes future features.
