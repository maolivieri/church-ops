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
