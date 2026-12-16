# Salesforce Journey Platform

Learn Salesforce the way consultants, developers, architects and production support teams actually work: from complete beginner to Architect through real projects, real bugs, production war rooms and architect decision-making.

## Running locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## How content works

All content is MDX, one file per piece, laid out by a fixed template.

| Type | Body file | Template |
| --- | --- | --- |
| Module | `src/content/modules/<slug>.mdx` | `content-templates/module.mdx` |
| Error entry | `src/content/errors/<slug>.mdx` | `content-templates/error.mdx` |
| War room | `src/content/war-rooms/<slug>.mdx` | `content-templates/war-room.mdx` |
| Decision question | `src/content/decisions/<slug>.mdx` | `content-templates/decision.mdx` |
| Scenario question set | `src/content/scenarios/<slug>.mdx` | `content-templates/scenario-set.mdx` |

To add a piece: copy its template into the right folder, then add an entry (slug, title, summary) to `src/content/registry.ts`. The page, navigation and static route are generated from the registry.

MDX files can use these components without importing them:

- `<Callout type="bug|architect|lab|note" title="...">` for real bugs, architect lessons and labs
- `<DebugFlow title="..." steps={["...", "..."]} />` for step-by-step diagnosis paths
- `<ChoiceQuiz question="..." choices={[{ label, verdict: "best|possible|wrong", explanation }]} />` for war room diagnoses, decisions and scenario questions
- `<Reveal label="...">` to hide a root cause until the learner opens it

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
