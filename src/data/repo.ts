/**
 * Data access. Every function takes the database as its first argument so
 * tests run against an in-memory Postgres (PGlite).
 */
import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, gt, gte, isNull, like } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  assignments,
  eventSongs,
  events,
  leaders,
  loginTokens,
  ministries,
  roles,
  sessions,
  shareLinks,
  songs,
  soundVersions,
  unavailability,
  volunteerRoles,
  volunteers,
} from "../db/schema";
import {
  addDays,
  addMinutes,
  LOGIN_LINK_MINUTES,
  mayRequestLink,
  normalizeEmail,
  SESSION_DAYS,
  type Leader,
} from "../domain/access";
import { checkAssignment, hasError, rankCandidates, type Candidate, type Issue, type VolunteerFacts } from "../domain/schedule";
import { monthOf } from "../domain/dates";
import { buildPublicSchedule } from "../domain/public-schedule";
import { isInRepertoire, move, nextPosition, titleKey, without } from "../domain/repertoire";
import { soundSchema, type SoundData } from "../domain/sound";

// ── Ministries and roles ────────────────────────────────────────────────────

export async function createMinistry(db: Db, name: string) {
  const [row] = await db.insert(ministries).values({ name }).returning();
  return row;
}

export async function createRole(db: Db, ministryId: number, name: string, needed = 1) {
  const [row] = await db.insert(roles).values({ ministryId, name, needed }).returning();
  return row;
}

export async function listMinistries(db: Db) {
  const [all, allRoles] = await Promise.all([
    db.select().from(ministries).orderBy(asc(ministries.name)),
    db.select().from(roles).orderBy(asc(roles.name)),
  ]);
  return all.map((m) => ({ ...m, roles: allRoles.filter((r) => r.ministryId === m.id) }));
}

// ── Volunteers ──────────────────────────────────────────────────────────────

export async function createVolunteer(db: Db, input: { name: string; email?: string | null; roleIds: number[] }) {
  return db.transaction(async (tx) => {
    const [v] = await tx.insert(volunteers).values({ name: input.name, email: input.email ?? null }).returning();
    if (input.roleIds.length) {
      await tx.insert(volunteerRoles).values(input.roleIds.map((roleId) => ({ volunteerId: v.id, roleId })));
    }
    return v;
  });
}

export async function addUnavailability(db: Db, volunteerId: number, date: string, note?: string | null) {
  await db.insert(unavailability).values({ volunteerId, date, note: note ?? null }).onConflictDoNothing();
}

export async function removeUnavailability(db: Db, id: number) {
  await db.delete(unavailability).where(eq(unavailability.id, id));
}

export type VolunteerWithDetails = VolunteerFacts & {
  email: string | null;
  unavailability: { id: number; date: string; note: string | null }[];
};

/** Volunteers with their roles and unavailable days — the facts the rules need. */
export async function volunteerFacts(db: Db): Promise<VolunteerWithDetails[]> {
  const [vs, vr, un] = await Promise.all([
    db.select().from(volunteers).orderBy(asc(volunteers.name)),
    db.select().from(volunteerRoles),
    db.select().from(unavailability).orderBy(asc(unavailability.date)),
  ]);
  return vs.map((v) => {
    const mine = un.filter((u) => u.volunteerId === v.id);
    return {
      id: v.id,
      name: v.name,
      email: v.email,
      roleIds: vr.filter((r) => r.volunteerId === v.id).map((r) => r.roleId),
      unavailableDates: mine.map((u) => u.date),
      unavailability: mine.map(({ id, date, note }) => ({ id, date, note })),
    };
  });
}

// ── Events and assignments ──────────────────────────────────────────────────

export async function createEvent(db: Db, input: { title: string; date: string; time: string }) {
  const [row] = await db.insert(events).values(input).returning();
  return row;
}

export async function deleteEvent(db: Db, id: number) {
  await db.delete(events).where(eq(events.id, id));
}

export async function getEvent(db: Db, id: number) {
  const [row] = await db.select().from(events).where(eq(events.id, id));
  return row;
}

/** Events from `fromDay` on, with how many of the needed slots are filled. */
export async function listEvents(db: Db, fromDay: string) {
  const [evs, allRoles, all] = await Promise.all([
    db.select().from(events).where(gte(events.date, fromDay)).orderBy(asc(events.date), asc(events.time)),
    db.select().from(roles),
    db.select().from(assignments),
  ]);
  const needed = allRoles.reduce((sum, r) => sum + r.needed, 0);
  return evs.map((e) => ({ ...e, filled: all.filter((a) => a.eventId === e.id).length, needed }));
}

/** Assignments per volunteer in a month (YYYY-MM). */
export async function monthLoad(db: Db, month: string): Promise<Map<number, number>> {
  const rows = await db
    .select({ volunteerId: assignments.volunteerId })
    .from(assignments)
    .innerJoin(events, eq(events.id, assignments.eventId))
    .where(like(events.date, `${month}-%`));
  const load = new Map<number, number>();
  for (const r of rows) load.set(r.volunteerId, (load.get(r.volunteerId) ?? 0) + 1);
  return load;
}

export interface RoleSlot {
  role: { id: number; name: string; needed: number };
  assigned: { assignmentId: number; volunteerId: number; name: string; issues: Issue[] }[];
  candidates: Candidate[];
}

/** Everything the event page shows: per ministry, per role, who is assigned
 *  (with any warnings) and who could be added, ranked. */
export async function eventSchedule(db: Db, eventId: number) {
  const event = await getEvent(db, eventId);
  if (!event) return null;
  const [facts, current, load, ms] = await Promise.all([
    volunteerFacts(db),
    db.select().from(assignments).where(eq(assignments.eventId, eventId)),
    monthLoad(db, monthOf(event.date)),
    listMinistries(db),
  ]);
  const byId = new Map(facts.map((v) => [v.id, v]));

  const ministriesWithSlots = ms.map((m) => ({
    id: m.id,
    name: m.name,
    slots: m.roles.map((role): RoleSlot => {
      const here = current.filter((a) => a.roleId === role.id);
      return {
        role: { id: role.id, name: role.name, needed: role.needed },
        assigned: here.map((a) => {
          const v = byId.get(a.volunteerId)!;
          const others = current.filter((o) => o.id !== a.id);
          return {
            assignmentId: a.id,
            volunteerId: v.id,
            name: v.name,
            issues: checkAssignment({ eventDate: event.date, roleId: role.id, volunteer: v, eventAssignments: others }),
          };
        }),
        candidates: rankCandidates({ eventDate: event.date, roleId: role.id, eventAssignments: current }, facts, load),
      };
    }),
  }));
  return { event, ministries: ministriesWithSlots };
}

export class AssignmentError extends Error {
  constructor(public issues: Issue[]) {
    super(`assignment blocked: ${issues.map((i) => i.code).join(", ")}`);
  }
}

/**
 * Assign a volunteer to a role at an event. Blocking rules throw
 * AssignmentError; warnings are returned for the caller to show.
 *
 * Two leaders assigning the same person to the same role at once is stopped
 * by the unique index; the "other role" warning can race, and is only a
 * warning.
 */
export async function assign(db: Db, input: { eventId: number; roleId: number; volunteerId: number }): Promise<Issue[]> {
  const event = await getEvent(db, input.eventId);
  if (!event) throw new Error(`event ${input.eventId} not found`);
  const volunteer = (await volunteerFacts(db)).find((v) => v.id === input.volunteerId);
  if (!volunteer) throw new Error(`volunteer ${input.volunteerId} not found`);
  const current = await db.select().from(assignments).where(eq(assignments.eventId, input.eventId));
  const issues = checkAssignment({ eventDate: event.date, roleId: input.roleId, volunteer, eventAssignments: current });
  if (hasError(issues)) throw new AssignmentError(issues);
  await db.insert(assignments).values(input);
  return issues;
}

export async function unassign(db: Db, assignmentId: number) {
  await db.delete(assignments).where(eq(assignments.id, assignmentId));
}

// ── Leaders, sign-in links and sessions (R11) ───────────────────────────────

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

/** Allow an e-mail to sign in as a leader. Idempotent. */
export async function addLeader(db: Db, email: string): Promise<Leader> {
  const normalized = normalizeEmail(email);
  await db.insert(leaders).values({ email: normalized }).onConflictDoNothing();
  const [row] = await db.select().from(leaders).where(eq(leaders.email, normalized));
  return row;
}

/**
 * Create a one-time sign-in link token for a leader's e-mail. Returns null —
 * and stores nothing — when the e-mail is not a leader's or too many links
 * were already requested; callers must answer the same either way.
 */
export async function requestLoginToken(db: Db, email: string, now: Date): Promise<string | null> {
  const [leader] = await db.select().from(leaders).where(eq(leaders.email, normalizeEmail(email)));
  if (!leader) return null;
  const since = addMinutes(now, -LOGIN_LINK_MINUTES);
  const recent = await db
    .select({ id: loginTokens.id })
    .from(loginTokens)
    .where(and(eq(loginTokens.leaderId, leader.id), gt(loginTokens.createdAt, since)));
  if (!mayRequestLink(recent.length)) return null;
  const token = newToken();
  await db.insert(loginTokens).values({
    leaderId: leader.id,
    tokenHash: hash(token),
    createdAt: now,
    expiresAt: addMinutes(now, LOGIN_LINK_MINUTES),
  });
  return token;
}

/** Spend a sign-in link and open a session. Null when the link is unknown,
 *  expired or already used. The single UPDATE makes "once" hold under races. */
export async function consumeLoginToken(db: Db, token: string, now: Date): Promise<{ sessionToken: string; expiresAt: Date } | null> {
  const [spent] = await db
    .update(loginTokens)
    .set({ usedAt: now })
    .where(and(eq(loginTokens.tokenHash, hash(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, now)))
    .returning();
  if (!spent) return null;
  const sessionToken = newToken();
  const expiresAt = addDays(now, SESSION_DAYS);
  await db.insert(sessions).values({ leaderId: spent.leaderId, tokenHash: hash(sessionToken), expiresAt });
  return { sessionToken, expiresAt };
}

/** The leader behind a session cookie, or null. */
export async function leaderForSession(db: Db, sessionToken: string, now: Date): Promise<Leader | null> {
  const [row] = await db
    .select({ id: leaders.id, email: leaders.email })
    .from(sessions)
    .innerJoin(leaders, eq(leaders.id, sessions.leaderId))
    .where(and(eq(sessions.tokenHash, hash(sessionToken)), gt(sessions.expiresAt, now)));
  return row ?? null;
}

export async function endSession(db: Db, sessionToken: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hash(sessionToken)));
}

// ── Public schedule link (R12) ──────────────────────────────────────────────

/** The leader's own link token, or null if they never made one. */
export async function shareLinkForLeader(db: Db, leaderId: number): Promise<string | null> {
  const [row] = await db.select().from(shareLinks).where(eq(shareLinks.leaderId, leaderId));
  return row?.token ?? null;
}

/** Make (or replace) a leader's link. The old token stops working at once;
 *  other leaders' links are untouched. One upsert, so races leave one row. */
export async function rotateShareLink(db: Db, leaderId: number, now: Date): Promise<string> {
  const token = newToken();
  await db
    .insert(shareLinks)
    .values({ leaderId, token, createdAt: now })
    .onConflictDoUpdate({ target: shareLinks.leaderId, set: { token, createdAt: now } });
  return token;
}

export async function shareLinkValid(db: Db, token: string): Promise<boolean> {
  const [row] = await db.select({ id: shareLinks.id }).from(shareLinks).where(eq(shareLinks.token, token));
  return Boolean(row);
}

/** Events from `fromDay` on with only names and open places — no e-mails,
 *  warnings, candidates or monthly load (R12). */
export async function publicSchedule(db: Db, fromDay: string) {
  const [evs, ms, rows] = await Promise.all([
    db.select().from(events).where(gte(events.date, fromDay)).orderBy(asc(events.date), asc(events.time)),
    listMinistries(db),
    db
      .select({ eventId: assignments.eventId, roleId: assignments.roleId, volunteerName: volunteers.name })
      .from(assignments)
      .innerJoin(volunteers, eq(volunteers.id, assignments.volunteerId)),
  ]);
  const tunes = await db
    .select({
      eventId: eventSongs.eventId,
      position: eventSongs.position,
      title: songs.title,
      key: eventSongs.key,
      chart: songs.chart,
      defaultKey: songs.defaultKey,
    })
    .from(eventSongs)
    .innerJoin(songs, eq(songs.id, eventSongs.songId));
  return buildPublicSchedule(evs, ms, rows, tunes);
}

// ── Songs and repertoire (R13–R16) ──────────────────────────────────────────

/** Add a song to the catalogue. A repeated title (ignoring case and accents)
 *  violates the unique index on `title_key`. */
export async function createSong(db: Db, input: { title: string; defaultKey?: string | null }) {
  const title = input.title.trim();
  const [row] = await db
    .insert(songs)
    .values({ title, titleKey: titleKey(title), defaultKey: input.defaultKey ?? null })
    .returning();
  return row;
}

/** The catalogue, with in how many events each song is used. */
export async function listSongs(db: Db) {
  const [all, used] = await Promise.all([
    db.select().from(songs).orderBy(asc(songs.title)),
    db.select({ songId: eventSongs.songId, n: count() }).from(eventSongs).groupBy(eventSongs.songId),
  ]);
  const uses = new Map(used.map((u) => [u.songId, Number(u.n)]));
  return all.map((s) => ({ ...s, uses: uses.get(s.id) ?? 0 }));
}

/** Save (or clear, with null) a song's chord chart, written in its default key (R17). */
export async function setSongChart(db: Db, songId: number, chart: string | null) {
  await db.update(songs).set({ chart }).where(eq(songs.id, songId));
}

export class SongInUseError extends Error {
  constructor(public events: number) {
    super(`song is used in ${events} events`);
  }
}

/** Remove a song from the catalogue; blocked while any event uses it (R16). */
export async function deleteSong(db: Db, songId: number) {
  const [{ n }] = await db.select({ n: count() }).from(eventSongs).where(eq(eventSongs.songId, songId));
  if (Number(n) > 0) throw new SongInUseError(Number(n));
  await db.delete(songs).where(eq(songs.id, songId));
}

/** The repertoire of an event, in order. */
export async function eventRepertoire(db: Db, eventId: number) {
  return db
    .select({
      id: eventSongs.id,
      songId: songs.id,
      title: songs.title,
      key: eventSongs.key,
      position: eventSongs.position,
      chart: songs.chart,
      defaultKey: songs.defaultKey,
    })
    .from(eventSongs)
    .innerJoin(songs, eq(songs.id, eventSongs.songId))
    .where(eq(eventSongs.eventId, eventId))
    .orderBy(asc(eventSongs.position));
}

export class DuplicateSongError extends Error {}

/** Add a song at the end of an event's repertoire, in `key` or the song's
 *  default key (R14). The same song twice is refused (R15). */
export async function addToRepertoire(db: Db, input: { eventId: number; songId: number; key?: string | null }) {
  await db.transaction(async (tx) => {
    const [song] = await tx.select().from(songs).where(eq(songs.id, input.songId));
    if (!song) throw new Error(`song ${input.songId} not found`);
    const items = await tx.select().from(eventSongs).where(eq(eventSongs.eventId, input.eventId));
    if (isInRepertoire(items, input.songId)) throw new DuplicateSongError();
    await tx.insert(eventSongs).values({
      eventId: input.eventId,
      songId: input.songId,
      position: nextPosition(items),
      key: input.key ?? song.defaultKey,
    });
  });
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function renumber(tx: Tx, ids: number[]) {
  for (const [i, id] of ids.entries()) await tx.update(eventSongs).set({ position: i + 1 }).where(eq(eventSongs.id, id));
}

/** Move an item one place up or down; numbering stays 1, 2, 3… */
export async function moveInRepertoire(db: Db, eventId: number, itemId: number, direction: "up" | "down") {
  await db.transaction(async (tx) => {
    const items = await tx.select().from(eventSongs).where(eq(eventSongs.eventId, eventId));
    await renumber(tx, move(items, itemId, direction));
  });
}

export async function removeFromRepertoire(db: Db, eventId: number, itemId: number) {
  await db.transaction(async (tx) => {
    const items = await tx.select().from(eventSongs).where(eq(eventSongs.eventId, eventId));
    await tx.delete(eventSongs).where(and(eq(eventSongs.id, itemId), eq(eventSongs.eventId, eventId)));
    await renumber(tx, without(items, itemId));
  });
}

/** Change the key of one item; other events are untouched (R14). */
export async function setRepertoireKey(db: Db, eventId: number, itemId: number, key: string | null) {
  await db.update(eventSongs).set({ key }).where(and(eq(eventSongs.id, itemId), eq(eventSongs.eventId, eventId)));
}

// ── Sound area (R18, R19) ───────────────────────────────────────────────────

export interface SoundVersionInfo {
  id: number;
  createdAt: Date;
  savedBy: string;
  note: string | null;
}

export type SoundVersion = SoundVersionInfo & { data: SoundData };

/** Versions, newest first, without their (large) snapshot. */
export async function listSoundVersions(db: Db): Promise<SoundVersionInfo[]> {
  return db
    .select({ id: soundVersions.id, createdAt: soundVersions.createdAt, savedBy: soundVersions.savedBy, note: soundVersions.note })
    .from(soundVersions)
    .orderBy(desc(soundVersions.id));
}

/** One version, or the latest when `id` is omitted. Null when there is none. */
export async function getSoundVersion(db: Db, id?: number): Promise<SoundVersion | null> {
  const [row] = await db
    .select()
    .from(soundVersions)
    .where(id === undefined ? undefined : eq(soundVersions.id, id))
    .orderBy(desc(soundVersions.id))
    .limit(1);
  return row ? { ...row, data: soundSchema.parse(row.data) } : null;
}

/** Save = a new version. Earlier versions are never touched (R19). */
export async function saveSoundVersion(
  db: Db,
  input: { data: SoundData; savedBy: string; note?: string | null; now: Date },
): Promise<SoundVersionInfo> {
  const [row] = await db
    .insert(soundVersions)
    .values({ data: input.data, savedBy: input.savedBy, note: input.note || null, createdAt: input.now })
    .returning({ id: soundVersions.id, createdAt: soundVersions.createdAt, savedBy: soundVersions.savedBy, note: soundVersions.note });
  return row;
}

/** Restore = a new version with the old content. Null when `id` does not exist. */
export async function restoreSoundVersion(db: Db, id: number, savedBy: string, now: Date): Promise<SoundVersionInfo | null> {
  const old = await getSoundVersion(db, id);
  if (!old) return null;
  return saveSoundVersion(db, { data: old.data, savedBy, note: `Restaurada da versão ${old.id}`, now });
}
