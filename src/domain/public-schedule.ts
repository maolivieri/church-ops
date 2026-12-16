/**
 * The public schedule (R12) — what a visitor with the secret link may see.
 * Pure: it takes plain facts and returns only names and slots. Nothing here
 * can carry an e-mail, a warning or an unavailability, because its input has
 * none of them.
 */

export interface PublicEventInput {
  id: number;
  title: string;
  date: string;
  time: string;
}

export interface PublicMinistryInput {
  id: number;
  name: string;
  roles: { id: number; name: string; needed: number }[];
}

export interface PublicAssignmentInput {
  eventId: number;
  roleId: number;
  volunteerName: string;
}

export interface PublicRole {
  name: string;
  /** Volunteer names, in pt-BR order. */
  people: string[];
  /** How many places nobody has taken ("vaga aberta"), one line each. */
  open: number;
}

export interface PublicEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  ministries: { name: string; roles: PublicRole[] }[];
}

export function buildPublicSchedule(
  events: PublicEventInput[],
  ministries: PublicMinistryInput[],
  assignments: PublicAssignmentInput[],
): PublicEvent[] {
  return events.map((e) => ({
    id: e.id,
    title: e.title,
    date: e.date,
    time: e.time,
    ministries: ministries
      .filter((m) => m.roles.length > 0)
      .map((m) => ({
        name: m.name,
        roles: m.roles.map((r): PublicRole => {
          const people = assignments
            .filter((a) => a.eventId === e.id && a.roleId === r.id)
            .map((a) => a.volunteerName)
            .sort((a, b) => a.localeCompare(b, "pt-BR"));
          return { name: r.name, people, open: Math.max(0, r.needed - people.length) };
        }),
      })),
  }));
}
