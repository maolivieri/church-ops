import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createPgliteDb, type Db } from "@/db/client";
import { leaders } from "@/db/schema";
import * as repo from "@/data/repo";
import { buildPublicSchedule } from "@/domain/public-schedule";

const now = new Date("2026-12-20T10:00:00Z");

describe("public schedule view (R12)", () => {
  const ministries = [
    { id: 1, name: "Louvor", roles: [{ id: 10, name: "Vocal", needed: 3 }] },
    { id: 2, name: "Mídia", roles: [] },
  ];
  const events = [{ id: 1, title: "Culto", date: "2026-12-20", time: "19:00" }];

  it("lists names in order and one open place per missing person", () => {
    const [e] = buildPublicSchedule(events, ministries, [
      { eventId: 1, roleId: 10, volunteerName: "Zeca" },
      { eventId: 1, roleId: 10, volunteerName: "Ágata" },
    ]);
    expect(e.ministries).toEqual([{ name: "Louvor", roles: [{ name: "Vocal", people: ["Ágata", "Zeca"], open: 1 }] }]);
  });

  it("ignores people assigned to other events", () => {
    const [e] = buildPublicSchedule(events, ministries, [{ eventId: 2, roleId: 10, volunteerName: "Ana" }]);
    expect(e.ministries[0].roles[0]).toMatchObject({ people: [], open: 3 });
  });
});

describe("share link and public schedule (R12)", () => {
  let db: Db;
  let vocal: number;
  let ana: number;
  let sunday: number;
  let leaderA: number;
  let leaderB: number;

  beforeEach(async () => {
    db = await createPgliteDb();
    const worship = await repo.createMinistry(db, "Louvor");
    vocal = (await repo.createRole(db, worship.id, "Vocal", 2)).id;
    ana = (await repo.createVolunteer(db, { name: "Ana Teste", email: "ana@example.test", roleIds: [vocal] })).id;
    await repo.addUnavailability(db, ana, "2026-12-27", "viagem");
    sunday = (await repo.createEvent(db, { title: "Culto", date: "2026-12-20", time: "19:00" })).id;
    await repo.createEvent(db, { title: "Culto passado", date: "2026-12-06", time: "19:00" });
    leaderA = (await repo.addLeader(db, "a@example.test")).id;
    leaderB = (await repo.addLeader(db, "b@example.test")).id;
  });

  it("shows upcoming services with who serves and the open places", async () => {
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    const events = await repo.publicSchedule(db, "2026-12-16");
    expect(events.map((e) => e.title)).toEqual(["Culto"]);
    expect(events[0].ministries[0].roles[0]).toEqual({ name: "Vocal", people: ["Ana Teste"], open: 1 });
  });

  it("follows the leader's changes", async () => {
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    const { assigned } = (await repo.eventSchedule(db, sunday))!.ministries[0].slots[0];
    await repo.unassign(db, assigned[0].assignmentId);
    expect((await repo.publicSchedule(db, "2026-12-16"))[0].ministries[0].roles[0]).toMatchObject({ people: [], open: 2 });
  });

  it("carries no e-mail, warning or unavailability", async () => {
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    const json = JSON.stringify(await repo.publicSchedule(db, "2026-12-16"));
    expect(json).not.toMatch(/ana@example|example\.test|viagem|2026-12-27|issues|candidates/);
  });

  it("shows each song's chart moved to that service's key, and changing one service leaves the others (R14, R17)", async () => {
    const song = await repo.createSong(db, { title: "Música A", defaultKey: "G" });
    const other = (await repo.createEvent(db, { title: "Culto 2", date: "2026-12-27", time: "19:00" })).id;
    await repo.setSongChart(db, song.id, "G  D/F#  Em7\nGrande é o Senhor");
    await repo.addToRepertoire(db, { eventId: sunday, songId: song.id, key: "A" });
    await repo.addToRepertoire(db, { eventId: other, songId: song.id });

    let events = await repo.publicSchedule(db, "2026-12-16");
    expect(events[0].songs[0].chart).toEqual({ text: "A  E/G#  F#m7\nGrande é o Senhor", warning: null });
    expect(events[1].songs[0].chart).toEqual({ text: "G  D/F#  Em7\nGrande é o Senhor", warning: null });

    const [line] = await repo.eventRepertoire(db, sunday);
    await repo.setRepertoireKey(db, sunday, line.id, "F");
    events = await repo.publicSchedule(db, "2026-12-16");
    expect(events[0].songs[0].chart?.text).toBe("F  C/E  Dm7\nGrande é o Senhor");
    expect(events[1].songs[0].chart?.text).toBe("G  D/F#  Em7\nGrande é o Senhor");
  });

  it("shows no chart for a song without one, and clears a chart with null", async () => {
    const song = await repo.createSong(db, { title: "Música B", defaultKey: "C" });
    await repo.addToRepertoire(db, { eventId: sunday, songId: song.id });
    expect((await repo.publicSchedule(db, "2026-12-16"))[0].songs[0].chart).toBeNull();
    await repo.setSongChart(db, song.id, "C");
    expect((await repo.publicSchedule(db, "2026-12-16"))[0].songs[0].chart?.text).toBe("C");
    await repo.setSongChart(db, song.id, null);
    expect((await repo.publicSchedule(db, "2026-12-16"))[0].songs[0].chart).toBeNull();
  });

  it("opens only with a token a leader holds", async () => {
    const token = await repo.rotateShareLink(db, leaderA, now);
    expect(await repo.shareLinkValid(db, token)).toBe(true);
    expect(await repo.shareLinkValid(db, "nope")).toBe(false);
    expect(await repo.shareLinkValid(db, "")).toBe(false);
    expect(await repo.shareLinkForLeader(db, leaderA)).toBe(token);
    expect(await repo.shareLinkForLeader(db, leaderB)).toBeNull();
  });

  it("renewing replaces the old link, and only that leader's", async () => {
    const a1 = await repo.rotateShareLink(db, leaderA, now);
    const b1 = await repo.rotateShareLink(db, leaderB, now);
    const a2 = await repo.rotateShareLink(db, leaderA, now);
    expect(a2).not.toBe(a1);
    expect(await repo.shareLinkValid(db, a1)).toBe(false);
    expect(await repo.shareLinkValid(db, a2)).toBe(true);
    expect(await repo.shareLinkValid(db, b1)).toBe(true);
  });

  it("stops working when the leader is removed", async () => {
    const token = await repo.rotateShareLink(db, leaderA, now);
    await db.delete(leaders).where(eq(leaders.id, leaderA));
    expect(await repo.shareLinkValid(db, token)).toBe(false);
  });
});
