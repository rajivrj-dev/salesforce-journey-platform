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
