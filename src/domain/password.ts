/**
 * Password sign-in and roles (R21). Pure functions: the clock is passed in.
 */

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
/** Wrong passwords one e-mail may try inside the window. */
export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_FAILURE_WINDOW_MINUTES = 15;

export type Role = "leader" | "volunteer";

/** `null` when the password is acceptable, else a message for the user. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (password.length > MAX_PASSWORD_LENGTH) return `A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  return null;
}

/** Throttle: another attempt is allowed only below the failure limit. The
 *  block holds even if the next password is right. */
export function mayTryPassword(recentFailures: number): boolean {
  return recentFailures < MAX_LOGIN_FAILURES;
}

export interface MyAssignment {
  date: string;
  time: string;
  title: string;
  ministry: string;
  role: string;
}

/** A person's services from `today` on (YYYY-MM-DD), by date, time and title. */
export function upcomingAssignments(rows: MyAssignment[], today: string): MyAssignment[] {
  return rows
    .filter((r) => r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.title.localeCompare(b.title, "pt-BR"));
}
