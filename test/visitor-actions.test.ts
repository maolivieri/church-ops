import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPgliteDb, type Db } from "@/db/client";
import * as repo from "@/data/repo";

let db: Db;

// A visitor: no session cookie. Redirects throw, as in Next.js.
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: async () => db,
}));

beforeEach(async () => {
  db = await createPgliteDb();
});

function form(data: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}

describe("a visitor posting directly to an action (R11)", () => {
  it("is sent to sign-in and nothing is saved", async () => {
    const actions = await import("@/app/actions");

    await expect(actions.createMinistry(form({ name: "Louvor" }))).rejects.toThrow(/REDIRECT \/entrar\?error=/);
    await expect(actions.createEvent(form({ title: "Culto", date: "2099-01-04", time: "10:00" }))).rejects.toThrow(
      /REDIRECT \/entrar/,
    );
    await expect(actions.createVolunteer(form({ name: "Alice Teste" }))).rejects.toThrow(/REDIRECT \/entrar/);

    await expect(actions.rotateShareLink()).rejects.toThrow(/REDIRECT \/entrar/);

    await expect(actions.createSong(form({ title: "Música A" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.addSongToEvent(form({ eventId: "1", songId: "1" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.moveSong(form({ eventId: "1", itemId: "1", direction: "up" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.removeSongFromEvent(form({ eventId: "1", itemId: "1" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.setSongKey(form({ eventId: "1", itemId: "1", key: "G" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.deleteSong(form({ songId: "1" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.saveSongChart(form({ songId: "1", chart: "G C D" }))).rejects.toThrow(/REDIRECT \/entrar/);

    await expect(actions.saveSound(form({ "cfg.w": "26" }))).rejects.toThrow(/REDIRECT \/entrar/);
    await expect(actions.restoreSound(form({ versionId: "1" }))).rejects.toThrow(/REDIRECT \/entrar/);
    expect(await repo.listSoundVersions(db)).toHaveLength(0);

    expect(await repo.listSongs(db)).toHaveLength(0);
    expect(await repo.listMinistries(db)).toHaveLength(0);
    expect(await repo.listEvents(db, "1900-01-01")).toHaveLength(0);
    expect(await repo.volunteerFacts(db)).toHaveLength(0);
  });
});
