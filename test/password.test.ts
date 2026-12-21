import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, isUniqueViolation, type Db } from "@/db/client";
import * as repo from "@/data/repo";
import { hashPassword, verifyPassword } from "@/data/passwords";
import { addMinutes, canEdit } from "@/domain/access";
import {
  LOGIN_FAILURE_WINDOW_MINUTES,
  MAX_LOGIN_FAILURES,
  mayTryPassword,
  passwordProblem,
  upcomingAssignments,
} from "@/domain/password";
import { eq } from "drizzle-orm";
import { leaders, sessions, volunteers } from "@/db/schema";

const now = new Date("2026-12-20T10:00:00Z");
const GOOD = "uma-senha-bem-longa";

describe("password rules (R21)", () => {
  it("asks for 10 to 128 characters and nothing else", () => {
    expect(passwordProblem("curta123")).toMatch(/pelo menos 10/);
    expect(passwordProblem("a".repeat(129))).toMatch(/no máximo 128/);
    expect(passwordProblem("a".repeat(10))).toBeNull();
    expect(passwordProblem("a".repeat(128))).toBeNull();
  });

  it("blocks after 5 failures, even if the next password is right", () => {
    expect(mayTryPassword(MAX_LOGIN_FAILURES - 1)).toBe(true);
    expect(mayTryPassword(MAX_LOGIN_FAILURES)).toBe(false);
  });

  it("lists only today's and later services, by date and time", () => {
    const row = (date: string, time: string, title: string) => ({ date, time, title, ministry: "Louvor", role: "Vocal" });
    const out = upcomingAssignments(
      [row("2026-12-27", "19:00", "B"), row("2026-12-19", "19:00", "ontem"), row("2026-12-27", "09:00", "A"), row("2026-12-20", "19:00", "hoje")],
      "2026-12-20",
    );
    expect(out.map((r) => r.title)).toEqual(["hoje", "A", "B"]);
  });

  it("lets only a leader edit", () => {
    expect(canEdit({ role: "leader", id: 1, email: "a@example.test" })).toBe(true);
    expect(canEdit({ role: "volunteer", id: 1, email: "a@example.test", name: "Ana", mustChangePassword: false })).toBe(false);
  });
});

describe("password hashing", () => {
  it("never stores the password and salts each hash", async () => {
    const a = await hashPassword(GOOD);
    const b = await hashPassword(GOOD);
    expect(a).not.toContain(GOOD);
    expect(a).not.toBe(b);
    expect(await verifyPassword(GOOD, a)).toBe(true);
    expect(await verifyPassword("outra-senha-longa", a)).toBe(false);
    expect(await verifyPassword(GOOD, null)).toBe(false);
    expect(await verifyPassword(GOOD, "lixo")).toBe(false);
  });
});

let db: Db;

beforeEach(async () => {
  db = await createPgliteDb();
  await repo.addLeader(db, "lider@example.test");
});

async function ana(email: string | null = "Ana@Example.test") {
  return repo.createVolunteer(db, { name: "Ana Teste", email, roleIds: [] });
}

describe("leader password sign-in (R11, R21)", () => {
  it("signs a leader in with e-mail and password, ignoring e-mail case", async () => {
    expect(await repo.setLeaderPassword(db, "Lider@Example.test", GOOD)).toBe(true);
    const s = await repo.signInWithPassword(db, " LIDER@example.test ", GOOD, now);
    expect(s).toMatchObject({ role: "leader", mustChangePassword: false });
    expect(await repo.personForSession(db, s!.sessionToken, now)).toMatchObject({ role: "leader", email: "lider@example.test" });
    expect(await repo.leaderForSession(db, s!.sessionToken, now)).not.toBeNull();
  });

  it("stores only a hash", async () => {
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    const [row] = await db.select().from(leaders);
    expect(row.passwordHash).toMatch(/^scrypt\$/);
    expect(row.passwordHash).not.toContain(GOOD);
  });

  it("refuses the same way for an unknown e-mail and a wrong password", async () => {
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    expect(await repo.signInWithPassword(db, "lider@example.test", "senha-errada-aqui", now)).toBeNull();
    expect(await repo.signInWithPassword(db, "ninguem@example.test", GOOD, now)).toBeNull();
  });

  it("does not sign in a leader who has no password yet", async () => {
    expect(await repo.signInWithPassword(db, "lider@example.test", "", now)).toBeNull();
  });

  it("is only for e-mails on the leaders list", async () => {
    expect(await repo.setLeaderPassword(db, "outra@example.test", GOOD)).toBe(false);
  });

  it("blocks after 5 wrong tries for 15 minutes, even with the right password", async () => {
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    for (let i = 0; i < MAX_LOGIN_FAILURES; i++) {
      expect(await repo.signInWithPassword(db, "lider@example.test", "errada-errada", now)).toBeNull();
    }
    expect(await repo.signInWithPassword(db, "lider@example.test", GOOD, now)).toBeNull();
    // once the window has passed, the right password works again
    expect(await repo.signInWithPassword(db, "lider@example.test", GOOD, addMinutes(now, LOGIN_FAILURE_WINDOW_MINUTES + 1))).not.toBeNull();
  });

  it("counts failures per e-mail", async () => {
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    for (let i = 0; i < MAX_LOGIN_FAILURES; i++) await repo.signInWithPassword(db, "outro@example.test", "x", now);
    expect(await repo.signInWithPassword(db, "lider@example.test", GOOD, now)).not.toBeNull();
  });

  it("ends the leader's sessions when the password changes", async () => {
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    const s = (await repo.signInWithPassword(db, "lider@example.test", GOOD, now))!;
    await repo.setLeaderPassword(db, "lider@example.test", "outra-senha-longa");
    expect(await repo.personForSession(db, s.sessionToken, now)).toBeNull();
  });
});

describe("volunteer password sign-in (R21)", () => {
  it("stores the e-mail normalised and refuses a second volunteer with it", async () => {
    const a = await ana("  Ana@Example.TEST ");
    expect(a.email).toBe("ana@example.test");
    await expect(repo.createVolunteer(db, { name: "Outra Ana", email: "ANA@example.test", roleIds: [] })).rejects.toSatisfy(isUniqueViolation);
  });

  it("allows many volunteers without e-mail", async () => {
    await ana(null);
    await repo.createVolunteer(db, { name: "Bia Teste", roleIds: [] });
    await repo.createVolunteer(db, { name: "Caio Teste", email: "", roleIds: [] });
    expect(await repo.volunteerFacts(db)).toHaveLength(3);
  });

  it("makes a leader's temporary password work once, then forces a change", async () => {
    const a = await ana();
    expect(await repo.setTemporaryPassword(db, a.id, GOOD)).toBe("ok");
    const s = (await repo.signInWithPassword(db, "ana@example.test", GOOD, now))!;
    expect(s).toMatchObject({ role: "volunteer", mustChangePassword: true });
    expect(await repo.personForSession(db, s.sessionToken, now)).toMatchObject({ role: "volunteer", name: "Ana Teste", mustChangePassword: true });

    // same as the temporary one: refused
    expect(await repo.changeVolunteerPassword(db, a.id, s.sessionToken, GOOD)).toBe("same");
    expect(await repo.changeVolunteerPassword(db, a.id, s.sessionToken, "senha-nova-bem-longa")).toBe("ok");
    expect(await repo.personForSession(db, s.sessionToken, now)).toMatchObject({ mustChangePassword: false });
    expect(await repo.signInWithPassword(db, "ana@example.test", GOOD, now)).toBeNull();
    expect(await repo.signInWithPassword(db, "ana@example.test", "senha-nova-bem-longa", now)).toMatchObject({ mustChangePassword: false });
  });

  it("ends the other sessions on change and on a new temporary password, keeping the current one on change", async () => {
    const a = await ana();
    await repo.setTemporaryPassword(db, a.id, GOOD);
    const first = (await repo.signInWithPassword(db, "ana@example.test", GOOD, now))!;
    const second = (await repo.signInWithPassword(db, "ana@example.test", GOOD, now))!;
    await repo.changeVolunteerPassword(db, a.id, second.sessionToken, "senha-nova-bem-longa");
    expect(await repo.personForSession(db, first.sessionToken, now)).toBeNull();
    expect(await repo.personForSession(db, second.sessionToken, now)).not.toBeNull();

    await repo.setTemporaryPassword(db, a.id, "provisoria-outra-1");
    expect(await repo.personForSession(db, second.sessionToken, now)).toBeNull();
    expect(await db.select().from(sessions).where(eq(sessions.volunteerId, a.id))).toHaveLength(0);
  });

  it("needs an e-mail and refuses a leader's card", async () => {
    const noMail = await ana(null);
    expect(await repo.setTemporaryPassword(db, noMail.id, GOOD)).toBe("no-email");
    expect(await repo.setTemporaryPassword(db, 9999, GOOD)).toBe("not-found");
    const boss = await repo.createVolunteer(db, { name: "Líder Teste", email: "lider@example.test", roleIds: [] });
    expect(await repo.setTemporaryPassword(db, boss.id, GOOD)).toBe("is-leader");
    const [row] = await db.select().from(volunteers).where(eq(volunteers.id, boss.id));
    expect(row.passwordHash).toBeNull();
  });

  it("stores only a hash", async () => {
    const a = await ana();
    await repo.setTemporaryPassword(db, a.id, GOOD);
    const [row] = await db.select().from(volunteers).where(eq(volunteers.id, a.id));
    expect(row.passwordHash).not.toContain(GOOD);
  });

  it("is one identity for a leader who is also a volunteer", async () => {
    await repo.createVolunteer(db, { name: "Líder Teste", email: "lider@example.test", roleIds: [] });
    await repo.setLeaderPassword(db, "lider@example.test", GOOD);
    const s = (await repo.signInWithPassword(db, "lider@example.test", GOOD, now))!;
    expect(s.role).toBe("leader");
    expect(await repo.volunteerIdByEmail(db, "LIDER@example.test")).not.toBeNull();
  });
});

describe("my schedule (R21)", () => {
  it("lists only the volunteer's own services from today on", async () => {
    const ministry = await repo.createMinistry(db, "Louvor");
    const role = await repo.createRole(db, ministry.id, "Vocal");
    const a = await repo.createVolunteer(db, { name: "Ana Teste", email: "ana@example.test", roleIds: [role.id] });
    const b = await repo.createVolunteer(db, { name: "Bia Teste", email: "bia@example.test", roleIds: [role.id] });
    const past = await repo.createEvent(db, { title: "Passado", date: "2026-12-01", time: "10:00" });
    const next = await repo.createEvent(db, { title: "Domingo", date: "2026-12-27", time: "10:00" });
    const other = await repo.createEvent(db, { title: "Da Bia", date: "2026-12-28", time: "10:00" });
    await repo.assign(db, { eventId: past.id, roleId: role.id, volunteerId: a.id });
    await repo.assign(db, { eventId: next.id, roleId: role.id, volunteerId: a.id });
    await repo.assign(db, { eventId: other.id, roleId: role.id, volunteerId: b.id });
    expect(await repo.myAssignments(db, a.id, "2026-12-20")).toEqual([
      { date: "2026-12-27", time: "10:00", title: "Domingo", ministry: "Louvor", role: "Vocal" },
    ]);
  });
});
