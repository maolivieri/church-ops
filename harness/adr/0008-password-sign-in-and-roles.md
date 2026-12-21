# 0008 — Password sign-in with scrypt; leader and volunteer roles

- Status: Accepted
- Date: 2026-12-21
- Ticket: #35
- Complements ADR 0002 (magic links), which is not changed.

## Context

Only leaders could sign in, by e-mailed link. Volunteers need to see their own
schedule. E-mail is not configured in production yet, so first access cannot
depend on it (maintainer's answer on #35).

## Decision

- **Hash:** `scrypt` from `node:crypto` (no new dependency), random 16-byte salt
  per password, stored as `scrypt$salt$hash`; compared with `timingSafeEqual`.
  A missing hash still costs one derivation, so timing does not reveal who exists.
- **One identity per e-mail.** A leader's e-mail wins: if it is also a
  volunteer's, they sign in as leader (password on `leaders`) and "Minhas
  escalas" finds their volunteer card by e-mail. Volunteers' e-mails are stored
  normalised and unique (partial unique index; migration 0006 keeps the lowest
  id on duplicates and clears the e-mail of the others).
- **Roles:** `sessions` points at a leader *or* a volunteer. `requireLeader`
  stays the gate of every action; a volunteer is redirected to
  `/minhas-escalas` with "Sem permissão." Pages that visitors read
  (`/events`, `/volunteers`…) redirect a signed-in volunteer the same way.
- **First access without e-mail:** a leader's password is set by
  `npm run db:set-password` (hidden prompt, never an argument); a volunteer's
  is a temporary password typed by a leader, with `must_change_password`.
  "Forgot password" by e-mail waits for Resend.
- **Throttle:** `login_failures` rows; 5 failures per e-mail in 15 minutes
  block further attempts, even with the right password; same generic message.
- Changing a password ends the person's other sessions.

## Alternatives considered

- **argon2/bcrypt** — better-known, but a new dependency needing approval.
- **A separate `users` table** — cleaner long term, but a larger migration and
  rewrite of leaders/share links for this ticket.

## Consequences

Failures are counted per e-mail only (not per IP): someone can lock a known
address out for 15 minutes. Accepted for a small church app. Leaders keep
the magic link as a fallback.
