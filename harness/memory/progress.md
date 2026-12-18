# Progress and lessons

Append-only notes the agents leave for the next run. Newest at the bottom.
One entry per pull request at most; keep each to a few lines.

<!-- Format:
## YYYY-MM-DD — #N short title
- Learned: …
- Watch out: …
-->

## 2026-12-13 — harness installed
- Learned: `.gitignore` and ESLint ignores must be anchored (`/data/`), or
  `src/data/repo.ts` silently disappears from commits and CI.
- Watch out: Playwright needs a production build first (`npm run build`), and
  the e2e run uses its own PGlite directory (`data/e2e`).

## 2026-12-13 — #2 implementer blocked by a permission rule
- Learned: `Read(./data/**)` in `.claude/settings.json` matches `data/` at any
  depth, so it also denied `src/data/repo.ts`. Anchor to the project root with
  a leading `/`: `Read(/data/**)`.
- Watch out: the same unanchored-pattern trap as `.gitignore` and ESLint.

## 2026-12-13 — #2 leader login
- Learned: every server action must call `requireLeader()` first (R11); new
  actions need it too. e2e signs in by reading the link the server writes to
  `DEV_MAIL_FILE` (log mail mode), and the leader is added by
  `scripts/add-leader.ts` before `next start`.
- Watch out: e2e could not run in the implementer sandbox (no Chromium) —
  CI is the first real run. `docs/architecture.md` and `.env.example` were not
  updated (ask-first / denied); they should mention APP_URL, RESEND_API_KEY,
  MAIL_FROM, MAIL_MODE, db:add-leader.

## 2026-12-16 — #3 public schedule link
- Learned: Next 16 uses `src/proxy.ts` (not `middleware.ts`). It marks `/escala/*`
  with `x-public-page` so the root layout drops the header (leader e-mail, edit
  links) without moving existing pages into a route group.
- Watch out: e2e and a local `next start` smoke test were not possible in the
  implementer sandbox (no Chromium, server start denied) — CI is the first real
  e2e run. `docs/architecture.md` not updated (ask-first): should mention
  `/escala/[token]`, `share_links` and `src/proxy.ts`.

## 2026-12-16 — #6 repertoire
- Learned: R12 now includes the repertoire (ADR 0004). Bash here refuses
  heredocs and inline scripts — create and edit files with Write/Edit.
- Watch out: e2e not run in the sandbox (no Chromium) — CI is the first run.
  `docs/architecture.md` not updated (ask-first): should mention `songs`,
  `event_songs` and `src/domain/repertoire.ts`.

## 2026-12-18 — #33 database required in production
- Learned: `chooseDb()` (src/db/client.ts) throws in production without `DATABASE_URL` unless `DB_MODE=local` (ADR 0006); e2e sets it in `playwright.config.ts`. `docs/deploy.md` is the deploy guide (pt-BR).
- Watch out: any new production-mode script/server needs `DB_MODE=local` or a real `DATABASE_URL`.

## 2026-12-17 — #7 song charts
- Learned: charts are transposed on read (`src/domain/chart.ts`, ADR 0005); the public link shows them too (R12 amended). Heredocs are refused by Bash here, use Write/Edit.
- Watch out: `docs/architecture.md` not updated (ask-first): should mention `songs.chart` and `chart.ts`. e2e ran locally and passed.
