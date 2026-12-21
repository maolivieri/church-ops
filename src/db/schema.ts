import { sql } from "drizzle-orm";
import { pgTable, integer, text, boolean, primaryKey, uniqueIndex, timestamp, jsonb } from "drizzle-orm/pg-core";
import type { SoundData } from "../domain/sound";

/** A ministry: worship, media, welcome team, kids… */
export const ministries = pgTable("ministries", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(),
});

/** A role inside a ministry (vocals, guitar, sound desk) and how many people
 *  each event needs in it. */
export const roles = pgTable(
  "roles",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    ministryId: integer("ministry_id")
      .notNull()
      .references(() => ministries.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    needed: integer("needed").notNull().default(1),
  },
  (t) => [uniqueIndex("roles_ministry_name").on(t.ministryId, t.name)],
);

/** A person who serves. `email` is stored trimmed and lower-case, and is unique
 *  when present (R21): it is also the sign-in. `passwordHash` is a scrypt hash
 *  (never the password); `mustChangePassword` marks a leader-set temporary one. */
export const volunteers = pgTable(
  "volunteers",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    email: text("email"),
    passwordHash: text("password_hash"),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
  },
  (t) => [uniqueIndex("volunteers_email_unique").on(t.email).where(sql`${t.email} is not null`)],
);

/** Which roles a volunteer can serve in. */
export const volunteerRoles = pgTable(
  "volunteer_roles",
  {
    volunteerId: integer("volunteer_id")
      .notNull()
      .references(() => volunteers.id, { onDelete: "cascade" }),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.volunteerId, t.roleId] })],
);

/** Days a volunteer cannot serve. `date` is a local calendar day, YYYY-MM-DD. */
export const unavailability = pgTable(
  "unavailability",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    volunteerId: integer("volunteer_id")
      .notNull()
      .references(() => volunteers.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    note: text("note"),
  },
  (t) => [uniqueIndex("unavailability_volunteer_date").on(t.volunteerId, t.date)],
);

/** A service or event. Date and time are stored as local wall-clock strings
 *  (YYYY-MM-DD, HH:MM): a 10:00 service is at 10:00 wherever the server runs. */
export const events = pgTable("events", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
});

/** Who serves in which role at which event. */
export const assignments = pgTable(
  "assignments",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    volunteerId: integer("volunteer_id")
      .notNull()
      .references(() => volunteers.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("assignments_event_role_volunteer").on(t.eventId, t.roleId, t.volunteerId)],
);

/** People allowed to change schedules and registrations. `email` is stored
 *  trimmed and lower-case (see `normalizeEmail`). */
export const leaders = pgTable("leaders", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  email: text("email").notNull().unique(),
  /** scrypt hash set by `npm run db:set-password`; null = no password yet. */
  passwordHash: text("password_hash"),
});

/** Failed password sign-ins, to limit guessing (R21). Rows older than the
 *  window are pruned whenever a new one is recorded. */
export const loginFailures = pgTable("login_failures", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  email: text("email").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull(),
});

/** One-time sign-in links. Only the SHA-256 of the token is stored. */
export const loginTokens = pgTable("login_tokens", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  leaderId: integer("leader_id")
    .notNull()
    .references(() => leaders.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

/** A signed-in browser. The cookie holds the token; only its hash is stored. */
export const sessions = pgTable("sessions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  /** Exactly one of `leaderId` / `volunteerId` is set (R21). */
  leaderId: integer("leader_id").references(() => leaders.id, { onDelete: "cascade" }),
  volunteerId: integer("volunteer_id").references(() => volunteers.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** A leader's secret, read-only schedule link (R12). One per leader; the token
 *  is stored in clear so the leader can copy it again (see ADR 0003). */
export const shareLinks = pgTable("share_links", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  leaderId: integer("leader_id")
    .notNull()
    .unique()
    .references(() => leaders.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

/** A song in the catalogue (R13). `titleKey` is the title lower-cased and
 *  without accents, so "Grande é o Senhor" and "grande e o senhor" collide. */
export const songs = pgTable("songs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  title: text("title").notNull(),
  titleKey: text("title_key").notNull().unique(),
  defaultKey: text("default_key"),
  /** Chord chart as plain text, written in the default key (R17). */
  chart: text("chart"),
});

/** One line of an event's repertoire: a song, its place in the order and the
 *  key it is played in at that event (R14, R15). */
export const eventSongs = pgTable(
  "event_songs",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    songId: integer("song_id")
      .notNull()
      .references(() => songs.id),
    position: integer("position").notNull(),
    key: text("key"),
  },
  (t) => [uniqueIndex("event_songs_event_song").on(t.eventId, t.songId)],
);

/** One saved version of the sound area (R19): a full snapshot. Rows are only
 *  ever inserted — never updated or deleted. `savedBy` is the leader's e-mail. */
export const soundVersions = pgTable("sound_versions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  savedBy: text("saved_by").notNull(),
  note: text("note"),
  data: jsonb("data").$type<SoundData>().notNull(),
});
