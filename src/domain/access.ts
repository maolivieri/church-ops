/**
 * Who may change things (R11) and when a sign-in link may be used.
 * Pure functions: the clock is always passed in.
 */

export const LOGIN_LINK_MINUTES = 15;
export const SESSION_DAYS = 30;
/** Sign-in links one e-mail can ask for inside one link lifetime. */
export const MAX_LINK_REQUESTS = 3;

export interface Leader {
  id: number;
  email: string;
}

/** E-mails are compared trimmed and in lower case. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** A signed-in person: a leader, or a volunteer who only reads their own
 *  schedule (R21). */
export type Person =
  | { role: "leader"; id: number; email: string }
  | { role: "volunteer"; id: number; email: string; name: string; mustChangePassword: boolean };

/** R11: only a signed-in leader may change schedules and registrations. A
 *  volunteer signed in with a password never can (R21). */
export function canEdit(person: Leader | Person | null | undefined): person is Leader {
  if (!person) return false;
  return !("role" in person) || person.role === "leader";
}

export type LinkState = "ok" | "expired" | "used";

/** A sign-in link works once, until it expires. */
export function linkState(link: { expiresAt: Date; usedAt: Date | null }, now: Date): LinkState {
  if (link.usedAt) return "used";
  if (link.expiresAt.getTime() <= now.getTime()) return "expired";
  return "ok";
}

/** Throttle: how many links may still be sent given those already requested. */
export function mayRequestLink(recentRequests: number): boolean {
  return recentRequests < MAX_LINK_REQUESTS;
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}
