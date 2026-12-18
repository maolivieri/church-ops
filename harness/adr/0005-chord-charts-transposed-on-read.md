# 0005 — Store one plain-text chart per song and transpose it when shown

- Status: Accepted
- Date: 2026-12-17
- Ticket: #7

## Context

Musicians look for chords in PDFs, sites and notebooks. Each service plays a
song in its own key (R14), so the chart must follow that key.

## Decision

- `songs.chart` holds one plain-text chart in the song's default key. Nothing
  is stored per service; the chart is transposed when rendered, so changing a
  line's key is immediately reflected.
- A line is a chord line only when **every** token is a chord or a bar/repeat
  mark. Lyric lines such as "A paz de Deus" or "Em casa" are never touched.
  Chord detection is a pattern (root, quality, optional slash bass), no
  special syntax for the author.
- Accidentals follow the target key (F, Bb, Eb, Ab, Db, Gb and Dm, Gm, Cm, Fm
  → flats; others → sharps).
- Chart width is preserved: a wider chord eats following spaces (keeping one).
- R12 changes: the public link also shows the transposed chart inside
  `<details>`, with no JavaScript, forms or links. Charts are not personal data.

## Alternatives considered

- **A chart per service** — duplicates text and drifts from the catalogue.
- **Inline `[G]` chord syntax (ChordPro)** — needs authors to learn a format.
- **A music library for transposition** — new dependency (ask-first) for a
  small, well-tested function.

## Consequences

A lone-chord lyric line (just "A" or "E") would be read as a chord line. The
leader sees the result and can fix the chart. Slash chords such as "C/E" are
fine; unusual qualities outside the pattern leave the line unchanged.
