import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, isUniqueViolation, type Db } from "@/db/client";
import * as repo from "@/data/repo";

let db: Db;
let vocal: number;
let guitar: number;
let ana: number;
let bia: number;
let sunday: number;

beforeEach(async () => {
  db = await createPgliteDb(); // in-memory Postgres, fresh per test
  const worship = await repo.createMinistry(db, "Louvor");
  vocal = (await repo.createRole(db, worship.id, "Vocal", 2)).id;
  guitar = (await repo.createRole(db, worship.id, "Violão")).id;
  ana = (await repo.createVolunteer(db, { name: "Ana", roleIds: [vocal, guitar] })).id;
  bia = (await repo.createVolunteer(db, { name: "Bia", roleIds: [vocal] })).id;
  sunday = (await repo.createEvent(db, { title: "Culto", date: "2026-12-20", time: "19:00" })).id;
});

describe("repo", () => {
  it("assigns and shows the schedule per ministry and role", async () => {
    expect(await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana })).toEqual([]);
    const schedule = (await repo.eventSchedule(db, sunday))!;
    const [worship] = schedule.ministries;
    const vocalSlot = worship.slots.find((s) => s.role.name === "Vocal")!;
    expect(vocalSlot.assigned.map((a) => a.name)).toEqual(["Ana"]);
    expect(vocalSlot.candidates.map((c) => c.volunteer.name)).toEqual(["Bia"]);
    // Ana can still play guitar, with a warning.
    const guitarSlot = worship.slots.find((s) => s.role.name === "Violão")!;
    expect(guitarSlot.candidates[0].issues).toEqual([{ level: "warning", code: "other-role" }]);
  });

  it("refuses a blocked assignment and stores nothing", async () => {
    await expect(repo.assign(db, { eventId: sunday, roleId: guitar, volunteerId: bia })).rejects.toThrow(
      repo.AssignmentError,
    );
    const schedule = (await repo.eventSchedule(db, sunday))!;
    expect(schedule.ministries[0].slots.every((s) => s.assigned.length === 0)).toBe(true);
  });

  it("returns warnings for an unavailable volunteer but still assigns", async () => {
    await repo.addUnavailability(db, bia, "2026-12-20", "viagem");
    expect(await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: bia })).toEqual([
      { level: "warning", code: "unavailable" },
    ]);
  });

  it("counts filled slots against what the roles need", async () => {
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    const [event] = await repo.listEvents(db, "2026-12-01");
    expect(event).toMatchObject({ filled: 1, needed: 3 });
    expect(await repo.listEvents(db, "2026-12-21")).toEqual([]);
  });

  it("counts the month's load per volunteer", async () => {
    const later = (await repo.createEvent(db, { title: "Culto", date: "2026-12-27", time: "19:00" })).id;
    const nextMonth = (await repo.createEvent(db, { title: "Culto", date: "2027-01-03", time: "19:00" })).id;
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    await repo.assign(db, { eventId: later, roleId: vocal, volunteerId: ana });
    await repo.assign(db, { eventId: nextMonth, roleId: vocal, volunteerId: ana });
    expect((await repo.monthLoad(db, "2026-12")).get(ana)).toBe(2);
  });

  it("removes assignments with their event", async () => {
    await repo.assign(db, { eventId: sunday, roleId: vocal, volunteerId: ana });
    await repo.deleteEvent(db, sunday);
    expect((await repo.monthLoad(db, "2026-12")).size).toBe(0);
  });

  it("ignores a repeated unavailable day", async () => {
    await repo.addUnavailability(db, ana, "2026-12-20");
    await repo.addUnavailability(db, ana, "2026-12-20");
    const facts = await repo.volunteerFacts(db);
    expect(facts.find((v) => v.id === ana)!.unavailableDates).toEqual(["2026-12-20"]);
  });

  it("reports a duplicate ministry as a unique violation", async () => {
    const err = await repo.createMinistry(db, "Louvor").catch((e: unknown) => e);
    expect(isUniqueViolation(err)).toBe(true);
  });
});
