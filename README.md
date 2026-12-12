# church-ops

Volunteer and ministry management for churches.

**Version 1: scheduling.** Leaders set up ministries and roles, register
volunteers and the days they cannot serve, create services, and assign people.
The app blocks invalid assignments, warns about conflicts (unavailable,
already serving in another role) and ranks candidates so the load is spread
across the month. The interface is in Brazilian Portuguese.

Built by AI agents, ticket by ticket, with a human reviewing and merging every
pull request — using [agentic-dev-harness](https://github.com/maolivieri/agentic-dev-harness).
The roadmap (login, reminders, repertoire and chords, process sheets, files,
mobile, sound-desk integration) is the issue list.

## Run it locally

```bash
npm install
PGLITE_DIR=data/demo npm run db:seed    # fictitious demo data
PGLITE_DIR=data/demo npm run dev        # http://localhost:3000
npm test
```

No database server needed: locally the app uses PGlite (Postgres running
in-process). In production it uses Postgres on Supabase through
`DATABASE_URL` — see `.env.example` and `docs/architecture.md`.

## Data and privacy

This repository contains code and fictitious demo data only. A church's real
data — volunteers' names and contacts — lives only in that church's database.
