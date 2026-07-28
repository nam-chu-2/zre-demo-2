# PropertyPilot — AI Property Management POC

Proof of concept for: *"An AI assistant that organizes tenant messages, tracks maintenance requests, and keeps rental finances in one place."*

Three screens, each with a live AI feature powered by the Claude API (`claude-opus-5`):

| Screen | What it shows | AI feature |
|---|---|---|
| **Inbox** | Tenant messages across email/SMS/portal | One-click triage: urgency + category + summary + drafted reply; auto-create a maintenance ticket from a message |
| **Maintenance** | Kanban board (New → In Progress → Scheduled → Completed) | Tickets created by AI carry an "✨ AI-created" chip linking back to the source message |
| **Finances** | Stat tiles, income-vs-expense chart, rent roll, expenses | Plain-English monthly summary written from server-computed numbers |

## Run it

```bash
npm install
# paste your key into .env.local:  ANTHROPIC_API_KEY=sk-ant-...
npm run dev
```

Open http://localhost:3000. Without a key (or with `DEMO_MODE=offline` in `.env.local`), every AI feature silently uses convincing canned responses — that's the demo-day safety net, and it kicks in automatically on any API error or timeout too.

All data is seeded in-memory (`data/seed.json`) — **restarting the dev server resets to a clean slate**, which is exactly what you want between rehearsals.

## Suggested demo script (~5 min)

1. **Inbox** — open the burst-pipe message from Marcus Delgado → "✨ Triage with AI" → point out urgency/category badges, the summary, and the drafted reply. Edit a word, hit **Send reply**.
2. Click **Create maintenance ticket** → jump to **Maintenance** → the ticket is sitting in "New" with an AI-created chip. Move another ticket between columns.
3. *(Optional)* "**+ Simulate incoming message**" — let the client dictate a tenant message and watch it get triaged live.
4. **Finances** — walk the tiles (note the 10/11 collection rate), the 6-month chart, the late rent flagged in the roll → "✨ Generate AI summary" and read it aloud: it names Robert Ellison's late rent and the HVAC repair driving July expenses.

## Demo-day checklist

- [ ] `npm run dev` started **before** the call; open http://localhost:3000
- [ ] Fire one triage in advance to warm the connection
- [ ] Browser zoom ~110% for screen-share legibility
- [ ] If the network/key dies mid-demo: uncomment `DEMO_MODE=offline` in `.env.local` and restart — every feature keeps working on canned responses

## Notes

- The API key lives server-side only (Next.js route handlers under `app/api/`); the browser never talks to Anthropic directly.
- AI responses use structured outputs (JSON schema) so triage/ticket extraction can never return unparseable text.
- July 2026 is pinned as the "current month" in `lib/finance.ts` to keep the numbers deterministic.
