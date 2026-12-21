# CLAUDE.md

Read this first. It is the contract between this repository and any agent
working in it.

## What this repository is

**church-ops** — volunteer and ministry management for churches. Version 1 is
scheduling ("escalas"): leaders set up ministries and roles, register
volunteers and the days they cannot serve, create services, and assign people
to roles. Everything else (login, reminders, repertoire, chords, files…)
arrives as tickets.

Work arrives as a GitHub issue (a ticket) and is built by agents through the
workflow from [agentic-dev-harness](https://github.com/maolivieri/agentic-dev-harness):
plan, implement, test, open a PR. A human answers questions, reviews and
merges. Never merge.

## Layout

| Path | What |
| ---- | ---- |
| `src/domain/` | Business rules. Pure functions, no I/O. **Rules live here and nowhere else.** |
| `src/data/repo.ts` | All database reads and writes. Async; takes `db` as the first argument. |
| `src/db/` | Drizzle schema and client. Migrations in `drizzle/`. |
| `src/app/` | Next.js App Router pages and `actions.ts` (server actions). |
| `test/` | Vitest: domain and repo (in-memory Postgres via PGlite). |
| `e2e/` | Playwright, against a production build. |
| `scripts/` | `seed.ts` (fictitious demo data), `migrate.ts` (production migrations). |
| `docs/architecture.md` | How the app is built and why. Read before changing structure. |
| `harness/` | The agentic workflow: constitution, domain glossary and rules (R1…), ADRs, specs, memory. |

## Commands

```bash
npm ci                 # install
npm run lint           # eslint
npm run typecheck      # tsc
npm test               # vitest
npm run build          # production build
npm run e2e            # Playwright (needs a build first)
npm run db:generate    # new migration after a schema change
```

**Before opening a PR, run lint, typecheck, test and build — all must pass.**
Run e2e when you touched a page or an action.

## Conventions

- TypeScript strict. No `any`; no `@ts-ignore` without a comment saying why.
- Code, comments, commit messages, docs: **English**. User-facing text in the
  app: **Brazilian Portuguese**.
- A new business rule = a function in `src/domain/` + unit tests for it.
  Add it to `harness/domain/rules.md` with the next number, and new terms to
  `harness/domain/glossary.md`.
  Pages and actions call rules; they never re-implement them.
- Every input from a form is validated with zod in `actions.ts`.
- Dates are local calendar days (`YYYY-MM-DD`) and times `HH:MM`, stored as
  text. Never convert them through `Date` in the server's timezone; use
  `src/domain/dates.ts`.
- Schema change = edit `schema.ts`, run `db:generate`, commit the migration.
  Never edit a migration that is already on `main`.
- Pages and forms work server-side (server actions + redirect); client
  JavaScript only in interactive components (menu, drawer, dialogs). See
  ADR 0009. Build UI from the components in `src/components/ui/`.
- Tests describe behaviour a leader or volunteer would recognise.
- Keep PRs to one ticket. Unrelated problems you notice go in the PR
  description under "Noticed", not in the diff.

## Limits

You may, without asking: read any file except the ones below, edit code and
tests, add migrations, run the commands above.

**Ask in the issue or PR first** before you:
- add or upgrade a dependency;
- change the database schema in a way that drops or renames data;
- change `CLAUDE.md`, `docs/`, `.claude/` or anything in `.github/`;
- add an external service or network call.

**Never:**
- merge, approve, force-push, or push to `main`;
- read or print `.env` files or anything under the root `data/` folder
  (local database files — `src/data/` is code and is fine);
- connect to or migrate the production database (`DATABASE_URL`,
  `npm run db:migrate`) — only a human does that;
- put real people's data in code, tests, fixtures or seeds — use obviously
  fictitious names (see `scripts/seed.ts`);
- disable, skip or loosen a test to make CI pass;
- use `--permission-mode bypassPermissions`.

If the ticket is unclear, ask one round of specific questions instead of
guessing. If you are blocked, say what blocked you and stop.

## Agentic harness

@harness/HARNESS.md
