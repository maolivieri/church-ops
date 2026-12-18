import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, isUniqueViolation, type Db } from "@/db/client";
import * as repo from "@/data/repo";
import { inUseMessage, isInRepertoire, move, nextPosition, normalizeKey, titleKey, without } from "@/domain/repertoire";

describe("repertoire rules (R13–R16)", () => {
  const items = [
    { id: 1, songId: 10, position: 1 },
    { id: 2, songId: 11, position: 2 },
    { id: 3, songId: 12, position: 3 },
  ];

  it("treats titles that differ only by case, accents or spaces as the same song", () => {
    expect(titleKey("  Grande é o  Senhor ")).toBe(titleKey("grande E o senhor"));
    expect(titleKey("Santo")).not.toBe(titleKey("Santo Santo"));
  });

  it("accepts keys like G, F#, Bb and Am, and an empty key", () => {
    expect(normalizeKey("g")).toEqual({ ok: true, key: "G" });
    expect(normalizeKey(" f# ")).toEqual({ ok: true, key: "F#" });
    expect(normalizeKey("")).toEqual({ ok: true, key: null });
    expect(normalizeKey("H")).toEqual({ ok: false });
  });

  it("puts a new song at the end and refuses a repeated one", () => {
    expect(nextPosition([])).toBe(1);
    expect(nextPosition(items)).toBe(4);
    expect(isInRepertoire(items, 11)).toBe(true);
    expect(isInRepertoire(items, 99)).toBe(false);
  });

  it("moves an item up or down and stops at the edges", () => {
    expect(move(items, 2, "up")).toEqual([2, 1, 3]);
    expect(move(items, 2, "down")).toEqual([1, 3, 2]);
    expect(move(items, 1, "up")).toEqual([1, 2, 3]);
    expect(move(items, 3, "down")).toEqual([1, 2, 3]);
  });

  it("drops a removed item and keeps the order", () => {
    expect(without(items, 2)).toEqual([1, 3]);
  });

  it("says in how many services a song is used", () => {
    expect(inUseMessage(1)).toContain("1 culto.");
    expect(inUseMessage(3)).toContain("3 cultos");
  });
});

describe("repertoire in the database", () => {
  let db: Db;
  let sunday: number;
  let wednesday: number;
  let a: number;
  let b: number;
  let c: number;

  const titles = async (eventId: number) =>
    (await repo.eventRepertoire(db, eventId)).map((s) => `${s.position}. ${s.title} ${s.key ?? "-"}`);

  beforeEach(async () => {
    db = await createPgliteDb();
    sunday = (await repo.createEvent(db, { title: "Culto", date: "2099-01-10", time: "10:00" })).id;
    wednesday = (await repo.createEvent(db, { title: "Quarta", date: "2099-01-13", time: "19:30" })).id;
    a = (await repo.createSong(db, { title: "Música A", defaultKey: "C" })).id;
    b = (await repo.createSong(db, { title: "Música B" })).id;
    c = (await repo.createSong(db, { title: "Música C" })).id;
  });

  it("refuses a repeated title ignoring case and accents", async () => {
    await repo.createSong(db, { title: "Grande é o Senhor" });
    await expect(repo.createSong(db, { title: "grande e o senhor" })).rejects.toSatisfy(isUniqueViolation);
  });

  it("numbers songs 1, 2, 3 with the given key or the song's default", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: a, key: "G" });
    await repo.addToRepertoire(db, { eventId: sunday, songId: b, key: "D" });
    await repo.addToRepertoire(db, { eventId: sunday, songId: c });
    expect(await titles(sunday)).toEqual(["1. Música A G", "2. Música B D", "3. Música C -"]);
    await repo.addToRepertoire(db, { eventId: wednesday, songId: a });
    expect(await titles(wednesday)).toEqual(["1. Música A C"]);
  });

  it("refuses the same song twice at one service", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: a });
    await expect(repo.addToRepertoire(db, { eventId: sunday, songId: a })).rejects.toBeInstanceOf(repo.DuplicateSongError);
    expect(await titles(sunday)).toHaveLength(1);
  });

  it("keeps numbering continuous after moving and removing", async () => {
    for (const songId of [a, b, c]) await repo.addToRepertoire(db, { eventId: sunday, songId, key: "G" });
    const [, second, third] = await repo.eventRepertoire(db, sunday);
    await repo.moveInRepertoire(db, sunday, third.id, "up");
    expect(await titles(sunday)).toEqual(["1. Música A G", "2. Música C G", "3. Música B G"]);
    await repo.removeFromRepertoire(db, sunday, second.id);
    expect(await titles(sunday)).toEqual(["1. Música A G", "2. Música C G"]);
  });

  it("changes the key in one service without touching the other", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: a, key: "G" });
    await repo.addToRepertoire(db, { eventId: wednesday, songId: a, key: "G" });
    const [item] = await repo.eventRepertoire(db, sunday);
    await repo.setRepertoireKey(db, sunday, item.id, "A");
    expect(await titles(sunday)).toEqual(["1. Música A A"]);
    expect(await titles(wednesday)).toEqual(["1. Música A G"]);
  });

  it("blocks removing a song used in services and says how many", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: a });
    await repo.addToRepertoire(db, { eventId: wednesday, songId: a });
    await expect(repo.deleteSong(db, a)).rejects.toMatchObject({ events: 2 });
    expect((await repo.listSongs(db)).find((s) => s.id === a)?.uses).toBe(2);
    await repo.deleteSong(db, b); // unused: allowed
    expect((await repo.listSongs(db)).map((s) => s.title)).toEqual(["Música A", "Música C"]);
  });

  it("deletes the repertoire with its service but keeps the songs", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: a });
    await repo.deleteEvent(db, sunday);
    expect(await repo.eventRepertoire(db, sunday)).toEqual([]);
    expect(await repo.listSongs(db)).toHaveLength(3);
  });

  it("shows the repertoire, in order, on the public schedule (R12)", async () => {
    await repo.addToRepertoire(db, { eventId: sunday, songId: b, key: "D" });
    await repo.addToRepertoire(db, { eventId: sunday, songId: a, key: "G" });
    const [first] = await repo.publicSchedule(db, "2099-01-01");
    expect(first.songs).toEqual([
      { title: "Música B", key: "D", chart: null },
      { title: "Música A", key: "G", chart: null },
    ]);
  });
});
