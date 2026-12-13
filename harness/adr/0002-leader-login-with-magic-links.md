# 0002 — Leader login with e-mailed one-time links

- Status: Accepted
- Date: 2026-12-13
- Ticket: #2

## Context

Anyone with the URL could change schedules and delete data. Only leaders
should edit; leaders should not have passwords to remember; volunteers have no
accounts.

## Decision

- Leaders are e-mails on a `leaders` table, added by a human
  (`npm run db:add-leader -- email`, or the seed). Any leader can do everything.
- Sign-in by a magic link: 15 minutes, single use, then a 30-day session in an
  httpOnly cookie. Tokens and session ids are random 32 bytes; only their
  SHA-256 is stored.
- Opening the link shows a button; the button spends it (a POST). Mail
  scanners that pre-open links would otherwise burn the token.
- Up to 3 links per e-mail per 15 minutes. Unknown e-mails and throttled
  ones get the same on-screen answer as real ones.
- E-mail goes through Resend's HTTP API called with `fetch` (no new
  dependency; env `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`). Without a key the
  link is logged — in production only if `MAIL_MODE=log` is set on purpose.
- Every server action calls `requireLeader()` first; hiding buttons is only
  a convenience.

## Alternatives considered

- **Password or Google login** — out of scope in the ticket.
- **Link that signs in on GET** — simpler, but fragile with mail scanners.
- **Auth library** — more code and a dependency we need approval for.

## Consequences

- A human must add the first leader in each environment, and set the Resend
  variables in production.
- Sessions are server-side, so sign-out and revocation (delete rows) work.
- Expired rows in `login_tokens`/`sessions` are not purged yet.
