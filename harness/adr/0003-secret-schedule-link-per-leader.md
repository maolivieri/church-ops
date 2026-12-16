# 0003 — Secret public schedule link, one per leader

- Status: Accepted
- Date: 2026-12-16
- Ticket: #3

## Context

Leaders send a screenshot of the schedule to WhatsApp and it goes stale. They
want one fixed link volunteers open on a phone, always current, read-only. The
page lists people's names, so it must not be guessable.

## Decision

- `/escala/<token>`: a random 32-byte URL-safe token, in table `share_links`,
  **one row per leader** (unique `leader_id`, cascade on delete). Renewing
  upserts a new token, so only that leader's old link dies.
- The token is stored **in clear** (the maintainer chose this) so a leader can
  copy their link again. It is a read-only link to names; leaking the database
  already exposes the same names. Sign-in tokens stay hashed.
- The page exposes only names and open places (R12), is `force-dynamic`, and
  `src/proxy.ts` adds `no-referrer`, `noindex` and `no-store` and tells the
  root layout to omit the header, so a signed-in leader's e-mail never shows.
- Shows services from today on; history is a separate feature.

## Alternatives considered

- **Open `/escala`** — no secret; rejected, names are listed.
- **Hash only, show once** — safer, but leaders could not copy it again.
- **One global link** — one leader's renewal would break everyone's.
- **Route group with its own layout** — cleaner, but moves every page; the
  proxy header avoids a refactor in this ticket.

## Consequences

- A forwarded link can leak; renewing is the remedy.
- Removing a leader deletes their link; volunteers holding it get a 404.
