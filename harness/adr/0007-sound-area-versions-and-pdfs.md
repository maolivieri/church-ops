# 0007 — Sound area: JSON snapshot per version, PDFs drawn with jsPDF

- Status: Accepted
- Date: 2026-12-21
- Ticket: #40

## Context

The sound team keeps the desk patch, snakes, mixes and the strip labels in
loose tables and a local HTML file. The ticket moves them into the app, with
history and four PDF outputs, one of them in exact millimetres.

## Decision

- **One table, `sound_versions`, with the whole state as `jsonb`** (validated
  by a zod schema in `src/domain/sound.ts`, on write and on read). Save = insert;
  restore = insert a copy. Rows are never updated or deleted (R19). The
  label settings are part of the snapshot, so one Save is one version.
- **jsPDF** (4.2.1, approved on the ticket; 2.5.2 has known vulnerabilities)
  draws the PDFs on the server in millimetres, with the built-in Helvetica
  (covers Portuguese accents). Sizes come from pure functions
  (`cellSize`, `tapePieces`) that are unit-tested; `src/app/som/pdf.ts` only
  draws them.
- **Visitors reuse the leader's secret link** (R12): `/som/<token>`. No new
  token type, and renewing or removing a leader kills it the same way.
- Patch conflicts are warnings only, as a leader of a small team often has no
  alternative (same stance as R3/R4).

## Alternatives considered

- **Relational tables per version** (faders, mixes, outputs…) — many tables
  and joins for data that is always read and written as a whole.
- **Editing in place with an audit log** — a restore could not be a plain copy
  and history could be lost by mistake.
- **pdf-lib / pdfkit** — the reference layout was written for jsPDF, so the
  drawing code ports with the least risk.

## Consequences

Each version stores a full copy (a few KB). Querying inside versions (e.g. "who
used connector 05E last year") needs `jsonb` operators. An error of 1 mm only
shows on paper; the calibration PDF (100 mm ruler scaled by the correction)
exists for that.
