import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db/client";
import * as repo from "@/data/repo";
import { addMinutes, MAX_LINK_REQUESTS } from "@/domain/access";

const now = new Date("2026-12-20T10:00:00Z");
let db: Db;

beforeEach(async () => {
  db = await createPgliteDb();
  await repo.addLeader(db, "Lider@Example.test");
});

describe("leader sign-in (R11)", () => {
  it("signs a leader in with a link, ignoring e-mail case", async () => {
    const token = await repo.requestLoginToken(db, " lider@example.TEST ", now);
    expect(token).toBeTruthy();
    const session = await repo.consumeLoginToken(db, token!, now);
    expect(session).not.toBeNull();
    expect(await repo.leaderForSession(db, session!.sessionToken, now)).toMatchObject({ email: "lider@example.test" });
  });

  it("sends nothing to an e-mail that is not a leader's", async () => {
    expect(await repo.requestLoginToken(db, "visitante@example.test", now)).toBeNull();
  });

  it("works only once", async () => {
    const token = (await repo.requestLoginToken(db, "lider@example.test", now))!;
    expect(await repo.consumeLoginToken(db, token, now)).not.toBeNull();
    expect(await repo.consumeLoginToken(db, token, now)).toBeNull();
  });

  it("does not work after 15 minutes", async () => {
    const token = (await repo.requestLoginToken(db, "lider@example.test", now))!;
    expect(await repo.consumeLoginToken(db, token, addMinutes(now, 15))).toBeNull();
  });

  it("rejects a made-up link", async () => {
    expect(await repo.consumeLoginToken(db, "nope", now)).toBeNull();
  });

  it("limits how many links one e-mail can ask for", async () => {
    for (let i = 0; i < MAX_LINK_REQUESTS; i++) {
      expect(await repo.requestLoginToken(db, "lider@example.test", now)).toBeTruthy();
    }
    expect(await repo.requestLoginToken(db, "lider@example.test", now)).toBeNull();
    expect(await repo.requestLoginToken(db, "lider@example.test", addMinutes(now, 16))).toBeTruthy();
  });

  it("ends a session on sign-out and after 30 days", async () => {
    const token = (await repo.requestLoginToken(db, "lider@example.test", now))!;
    const { sessionToken } = (await repo.consumeLoginToken(db, token, now))!;
    expect(await repo.leaderForSession(db, sessionToken, addMinutes(now, 30 * 24 * 60))).toBeNull();
    expect(await repo.leaderForSession(db, sessionToken, now)).not.toBeNull();
    await repo.endSession(db, sessionToken);
    expect(await repo.leaderForSession(db, sessionToken, now)).toBeNull();
  });

  it("knows no one without a session", async () => {
    expect(await repo.leaderForSession(db, "nope", now)).toBeNull();
  });
});
