# Anchor — goal-anchored todo (Next.js PWA)

A Notes-simple checklist wrapped in a harness: every to-do is vetted against a
**measurable goal**, goals are weighted by **future-regret duels**, and Insights
shows whether you're actually going to *hit the outcomes* — not just how busy you were.

Built as a mobile-first, installable **PWA**.

## Run it

```bash
npm install
cp .env.example .env.local
# paste your OpenRouter key into .env.local
npm run dev
```

Open http://localhost:3000. For the PWA/offline behavior, run a production build
(the service worker and install prompt work against the built app):

```bash
npm run build
npm start
```

Then on your phone: open the URL in Safari/Chrome → **Add to Home Screen**.

## The loop

- **Today** — a Notes-style list. Tap the circle to complete, "drop" to close.
  Carried-over items from previous days sit up top with a day counter; items not
  tied to a goal are flagged. Adding a to-do forces a **goal-mapping** step.
- **Complete** → capture how long it took (quick chips + fine slider); the minutes
  feed the time analytics.
- **Drop** → a justification is required and remembered.
- **Goals** — each goal is measurable (`metric`, `current → target`, `unit`,
  deadline) and carries a **weight**. Tap **Check in** weekly to log the current
  number. A due check-in gates new work.
- **Duel** — "A year from now, which would sting more?" Every goal is paired against
  every other; your picks are *tallied* into weights (not a mood slider). Runs on its
  own from Goals, and automatically when a new goal is proposed so it has to earn its
  weight.
- **Grill me** — the first field accepts a full goal brief, not only a metric.
  Anchor retains the brief's strategy, constraints, assumptions, history, and
  quality bar while separately extracting measurable outcomes. It then runs a
  probing trade-off question, a neutral read-back, an automatically generated
  milestone track, and the duel.
- **Goal drafts** — unfinished grills are saved privately outside the active
  goal list for seven days after the last edit. Closing the grill preserves the
  current step and path answers; “rethink” returns to the original brief.
- **Milestones** — every new goal gets an adaptive second grill. Anchor asks only
  one question at a time about missing context that would materially change this
  particular path. It stops when another answer would not change the plan, while
  the user can choose “generate now” at any point. Anchor then
  generates goal-specific checkpoints instead of forcing linear increments or a
  universal blocker framework. Metric checkpoints close from weekly numbers;
  qualitative checkpoints require explicit confirmation. Goals shows the per-goal
  track and Insights shows the next checkpoints across the full portfolio.
- **Insights** — outcome projection (you vs. your pace vs. target pace, with a
  projected finish), intent-vs-reality drift (declared weight vs. actual time),
  return-on-effort (hours vs. progress bought), and an 8-week focus trend.

## Structure

```
app/
  layout.tsx        root layout, fonts, PWA metadata
  page.tsx          app shell, screen switch, SW registration
  globals.css       Organic warm-dark theme tokens
lib/
  types.ts          data model
  seed.ts           starter data
  projection.ts     outcome math + SVG chart geometry
  store.tsx         reducer + Context + localStorage persistence
  theme.ts          color/status helpers
components/
  TodayScreen / GoalsScreen / InsightsScreen / TabBar
  Duel.tsx          pairwise future-regret weighting
  Grill.tsx         new-goal grill-me flow
  sheets/           Map, Complete, Close, Check-in bottom sheets
public/
  manifest.json     PWA manifest
  sw.js             offline-first service worker
  icons/            app icons
```

## Data & persistence

All personal state lives client-side as JSON in `localStorage` under `anchor-todo-v4` (see
`lib/store.tsx`); there are no accounts, database, or sync service. The AI's stable
product context and voice rules live in `data/anchor-context.json`.

The grill calls OpenRouter through `app/api/grill/route.ts`, so the API key never
ships to the browser. Put `OPENROUTER_API_KEY` in `.env.local`. The default model is
`anthropic/claude-opus-4.8`; override it with `OPENROUTER_MODEL`. If the key is missing or
OpenRouter is unavailable, the same flow remains usable with a neutral local fallback.

## Theme

Warm-dark treatment of the **Organic** design system — espresso ground, terracotta
accent, sage second voice, Caprasimo headings over Figtree. Tokens are in
`app/globals.css`; change them there.
