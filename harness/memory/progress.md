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

## 2026-12-21 — #40 sound area
- Learned: `/som` (leader editor + PDFs, `?v=` for old versions) and `/som/[token]` (visitor, reuses the R12 link; `src/proxy.ts` matches `/som/:path+` but not `/som`). PDF sizes are decided in `src/domain/sound.ts`; `src/app/som/pdf.ts` only draws. jsPDF output is uncompressed, so tests read the PDF text. The sign-in throttle (3 links) leaves no room for a new e2e file: add tests to `e2e/schedule.spec.ts` and reuse `leaderSession`.
- Watch out: rotating the share link redirects; read the field with `expect.poll(...).not.toBe(before)`. `docs/architecture.md` not updated (ask-first): should mention `sound_versions`, `src/domain/sound.ts`, `src/app/som/`. Not done: a fictitious seed for the sound area (the area starts empty).

## 2026-12-21 — #35 password sign-in and volunteer role
- Learned: sessions point at a leader or a volunteer (ADR 0008, R21). `requireLeader` redirects volunteers; read pages use `pageLeader()` instead of `currentLeader()` so a volunteer is sent to `/minhas-escalas`. The sign-in page now has two forms: e2e must use the label "Endereço para receber o link" for the leader link. `db:set-password` needs a TTY, so e2e leaders still sign in by link; the 3-link throttle still applies, so new e2e tests go in `e2e/schedule.spec.ts` and reuse `leaderSession`.
- Watch out: migration 0006 clears the e-mail of duplicate volunteers (keeps the lowest id) — check production for duplicates before running it. `docs/architecture.md` not updated (ask-first): still says "no login yet".

## 2026-12-17 — #7 song charts
- Learned: charts are transposed on read (`src/domain/chart.ts`, ADR 0005); the public link shows them too (R12 amended). Heredocs are refused by Bash here, use Write/Edit.
- Watch out: `docs/architecture.md` not updated (ask-first): should mention `songs.chart` and `chart.ts`. e2e ran locally and passed.

## 2026-12-21 — #32 brand
- Learned: logo/banner use `src/app/brand.tsx` (unoptimized `next/image`, files in `public/brand/` untouched). Icons and `manifest.ts` point at `/brand/icon.png`. `og:image` is only emitted when `APP_URL` is set (needs an absolute URL). The public layout shows the logo as a plain image, no link (R12 amended).
- Watch out: set `APP_URL` in production or WhatsApp previews have no image. lint, typecheck, test, build and e2e passed locally.

## 2026-12-21 — #36 sidebar and UI kit
- Learned: Tailwind v4 + shadcn-style components in `src/components/ui/` (ADR 0009). Unlayered CSS beats Tailwind utilities, so legacy element rules live in `@layer components` in `globals.css`. The only client JS is `src/app/nav.tsx`. Radix sets the page `aria-hidden` while the drawer is open: locate the menu button by `button[aria-label="Abrir menu"]`, not by role. A failed e2e test restarts the worker and loses `leaderSession`, so later tests fail on sign-in throttling — fix the first failure.
- Watch out: `events/[id]` and `som` still use plain `<button>`/`<select>` (styled by the legacy layer) — migrate to the components when touched. `CLAUDE.md` still says "no client JavaScript" (ask-first): ADR 0009 has the wording.

## 2026-12-21 — sound area print views
- Learned: `/som` only edits channels and patches; printing is on `/som/mesa`, `/som/medusas`, `/som/traseira` and `/som/resumo`. `src/proxy.ts` must list each leader page under `/som/`, or it loses the header (treated as a secret link). PDF kinds `geral` and `patches` became `resumo`, `medusas` and `traseira`. Client JS: `mesa/label-view.tsx` (live preview) and `unsaved-warning.tsx`.
- Watch out: the numbering order on the real back of the Si Expression 3 was not verified (manual not reachable); `cfg.in1` sets it. Desk OUT connectors are not in the data, so they are not drawn. Photos suggest the snakes' AUX are numbered 1–4 (left) and 5–8 (right); the model numbers each snake from 1.
