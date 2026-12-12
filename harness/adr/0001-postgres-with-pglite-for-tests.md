# 0001 — Use Postgres in production and PGlite in development and tests

- Status: Accepted
- Date: 2026-12-13
- Ticket: — (decided before the harness was installed)

## Context

The app is public and its data is personal (volunteers' names and
availability). Data must live outside the repository, in a managed database
close to the users (Brazil), and every pull request — including ones written
by agents — must be testable in CI without credentials.

## Decision

Drizzle ORM over Postgres. Production uses a managed Postgres (Supabase,
São Paulo region) through `DATABASE_URL`, migrated only by a human with
`npm run db:migrate`. Development, unit tests, e2e and CI use PGlite
(Postgres compiled to WebAssembly), in memory or under `data/`.

## Alternatives considered

- **SQLite** — simplest locally, but a different dialect from production;
  the first version used it and was ported.
- **Postgres in Docker for tests** — same engine, but slower CI and one more
  thing for contributors and agents to run.

## Consequences

- Same SQL dialect everywhere; migrations are tested on every PR.
- No secret is needed in CI; agents never touch the production database.
- PGlite is single-connection: fine for tests and a demo, not for production.
