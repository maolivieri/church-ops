# 0004 — Repertoire per service, shown on the public link

- Status: Accepted
- Date: 2026-12-16
- Ticket: #6

## Context

The worship leader sends songs in a group chat. We want a song catalogue and
an ordered list (song + key) per service, visible with the schedule.

## Decision

- `songs` (catalogue) and `event_songs` (event, song, position, key). The key
  lives on the repertoire line, with the song's default as a starting value.
- `songs.title_key` (lower-case, no accents) is unique, so duplicates are
  caught by the database even under races (as R10 does for ministries).
- Positions are renumbered 1..n in a transaction on every move/remove; the
  last of two concurrent edits wins.
- **R12 changes:** the public link now also shows each service's repertoire
  (title and key, in order). It is still names/titles only, with no forms or
  links. Songs are not personal data.
- `event_songs.song_id` has no cascade: deleting a used song is blocked by
  the app (R16) and by the database.

## Alternatives considered

- **Key on the song only** — the same song is played in different keys.
- **Reorder by drag and drop** — needs client JavaScript; up/down forms work
  without it.
