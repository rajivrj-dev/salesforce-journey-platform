# Salesforce Journey Platform

Learn Salesforce the way consultants, developers, architects and production support teams actually work: from complete beginner to Architect through real projects, real bugs, production war rooms and architect decision-making.

## Running locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## How content works

**In the database** (edited on the site, no deploy needed):

- **Questions** (practice sets and level exams): `/admin/questions`. Code seed: `src/content/question-bank/`.
- **Incidents, the Error Encyclopedia and the release notes on /updates**: `/admin/content`. Code seed: `src/content/seed/library.json`, inserted once by `npm run build` (`scripts/migrate.mjs`); after that the database is the source of truth. Bodies are MDX, checked on save so they can only use the components listed below with plain values (no imports or code).
- **Daily additions**: Vercel Cron calls `/api/cron/daily-content` at 01:00 UTC. It adds 3 practice questions, 1 exam question, 1 incident and 1 error entry a day, and on Mondays checks official Salesforce sources for release changes. What goes live on its own is chosen on `/admin/content` (default: practice questions, illustrative incidents and errors; exam questions, real incidents and release changes wait as drafts). Needs `ANTHROPIC_API_KEY` and `CRON_SECRET`.

- **Lessons, deep dives, war rooms, decisions and scenario sets** (the course catalog): added, edited, published and retired on `/admin/content`. Each has a title, summary, MDX body and its own fields (a lesson's level and module number, a deep dive's level, lesson, minutes and tags, a war room's number, a scenario set's difficulty). Code seed: `src/content/seed/lessons.json`. Everything that depends on the catalog reads it through `getCatalog()` (`src/lib/catalog.ts`): pages, XP checks, badges, the guided path and the Pro paywall (the proxy keeps a one-minute copy). The browser gets it from `/api/catalog`. Slugs are stored in learners' completions, so they never change; retiring a page hides it but keeps the XP learners earned from it. Levels stay in code (`src/content/registry.ts`). `content-templates/` has the layout each kind follows.

Stored MDX bodies can use these components (and nothing else):

- `<Callout type="bug|architect|lab|note" title="...">` for real bugs, architect lessons and labs
- `<DebugFlow title="..." steps={["...", "..."]} />` for step-by-step diagnosis paths
- `<ChoiceQuiz question="..." choices={[{ label, verdict: "best|possible|wrong", explanation }]} />` for war room diagnoses, decisions and scenario questions
- `<Reveal label="...">` to hide a root cause until the learner opens it
- `<Compare>`, `<Flow>`, `<Mermaid chart={`...`} />` and `<DeepDive slug="..." />` for comparisons, flows, diagrams and deep-dive links
- `<QuestionSet bank="..." />` for a scored set of published practice questions

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, MDX. No backend in v1; deploy to Vercel.

## Accounts, XP, badges and the leaderboard

- **Auth:** [Better Auth](https://www.better-auth.com) (email + password; Google and GitHub buttons appear automatically when their keys are set). Routes: `/login`, `/profile`, `/leaderboard`, API at `/api/auth/*` and `/api/progress`.
- **Database:** any Postgres via Drizzle ORM (we use Neon's free plan through the Vercel Marketplace). Schema in `src/db/schema.ts`, SQL migrations in `drizzle/`. `npm run build` applies migrations first when `DATABASE_URL` is set.
- **Rules:** XP values, the rank ladder and every badge live in `src/lib/gamification.ts`. UI reads them through `useProgress()` from `src/components/progress-provider.tsx`.
- **Guests:** progress is kept in the browser and merged into the account on sign-in.
- **Without a database** the site still builds and works; sign-in buttons are hidden and progress stays in the browser.

Environment variables (Vercel → Project → Settings → Environment Variables):

| Name | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Added for you by the Neon integration. Use the pooled connection string. |
| `BETTER_AUTH_SECRET` | yes | 32+ random characters, e.g. `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | no | Defaults to the Vercel production domain. Sign-in also works on every Vercel alias/preview of the project; add other custom domains to `AUTH_ALLOWED_HOSTS` (comma separated). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables "Continue with Google". Redirect URI: `<site>/api/auth/callback/google`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Enables "Continue with GitHub". Callback: `<site>/api/auth/callback/github`. |
| `ANTHROPIC_API_KEY` | no | Turns on the AI question generator on `/admin/questions` and the daily content job. |
| `CRON_SECRET` | no | Lets Vercel Cron call `/api/cron/reminders` and `/api/cron/daily-content`. Any long random string. |
