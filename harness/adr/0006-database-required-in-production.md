# 0006 — Production requires DATABASE_URL; PGlite there needs DB_MODE=local

- Status: Accepted
- Date: 2026-12-18
- Ticket: #33

## Context

`getDb()` fell back to PGlite whenever `DATABASE_URL` was missing, also in
production. On Vercel that silently creates an empty database on temporary
disk, and the data disappears. The e2e run uses `next start` (production) with
PGlite on purpose.

## Decision

- `chooseDb()` in `src/db/client.ts` is a pure function: `DATABASE_URL` →
  Postgres; production without it → throw "DATABASE_URL is not set";
  otherwise PGlite.
- `DB_MODE=local` is the explicit escape hatch (like `MAIL_MODE=log`). Only
  `playwright.config.ts` sets it; `docs/deploy.md` says never to set it on Vercel.
- The check runs when `getDb()` is called, not on import, so `next build`
  works without a database.
- The app still never migrates a remote database (`npm run db:migrate`).

## Alternatives considered

- **Detect Vercel (`VERCEL=1`)** — ties the rule to one host; PGlite on any
  other production host would still lose data.
- **No escape hatch, e2e against Postgres** — needs a Postgres service in CI.

## Consequences

PR previews without `DATABASE_URL` show the error instead of an empty app.
