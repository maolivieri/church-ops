import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPgliteDb, type Db } from "@/db/client";
import * as repo from "@/data/repo";

let db: Db;
let cookie: string | undefined;

// A signed-in volunteer: the session cookie is set per test. Redirects throw.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined), set: () => {}, delete: () => {} }),
}));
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

function form(data: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}

const TEMP = "provisoria-1234";

beforeEach(async () => {
  db = await createPgliteDb();
  const ana = await repo.createVolunteer(db, { name: "Ana Teste", email: "ana@example.test", roleIds: [] });
  await repo.setTemporaryPassword(db, ana.id, TEMP);
  cookie = (await repo.signInWithPassword(db, "ana@example.test", TEMP, new Date()))!.sessionToken;
});

describe("a signed-in volunteer posting to a leader's action (R21)", () => {
  it("is sent to the password change first, while the password is temporary", async () => {
    const actions = await import("@/app/actions");
    await expect(actions.createMinistry(form({ name: "Louvor" }))).rejects.toThrow(/REDIRECT \/trocar-senha/);
    expect(await repo.listMinistries(db)).toHaveLength(0);
  });

  it("is refused with 'Sem permissão' and nothing changes, after changing the password", async () => {
    const actions = await import("@/app/actions");
    await expect(
      actions.changeOwnPassword(form({ password: "senha-nova-bem-longa", confirm: "senha-nova-bem-longa" })),
    ).rejects.toThrow(/REDIRECT \/minhas-escalas$/);

    const denied = /REDIRECT \/minhas-escalas\?error=Sem\+permiss/;
    await expect(actions.createMinistry(form({ name: "Louvor" }))).rejects.toThrow(denied);
    await expect(actions.createEvent(form({ title: "Culto", date: "2099-01-04", time: "10:00" }))).rejects.toThrow(denied);
    await expect(actions.createVolunteer(form({ name: "Bia Teste" }))).rejects.toThrow(denied);
    await expect(actions.assign(form({ eventId: "1", roleId: "1", volunteerId: "1" }))).rejects.toThrow(denied);
    await expect(actions.createSong(form({ title: "Música A" }))).rejects.toThrow(denied);
    await expect(actions.saveSound(form({ "cfg.w": "26" }))).rejects.toThrow(denied);
    await expect(actions.rotateShareLink()).rejects.toThrow(denied);
    // not even setting someone else's password
    await expect(actions.setVolunteerPassword(form({ volunteerId: "1", password: "outra-senha-longa" }))).rejects.toThrow(denied);

    expect(await repo.listMinistries(db)).toHaveLength(0);
    expect(await repo.listEvents(db, "1900-01-01")).toHaveLength(0);
    expect(await repo.volunteerFacts(db)).toHaveLength(1);
    expect(await repo.listSongs(db)).toHaveLength(0);
    expect(await repo.listSoundVersions(db)).toHaveLength(0);
    // Ana's password is still the one she chose
    expect(await repo.signInWithPassword(db, "ana@example.test", "outra-senha-longa", new Date())).toBeNull();
  });

  it("rejects a short or unconfirmed new password", async () => {
    const actions = await import("@/app/actions");
    await expect(actions.changeOwnPassword(form({ password: "curta", confirm: "curta" }))).rejects.toThrow(/REDIRECT \/trocar-senha\?error=/);
    await expect(
      actions.changeOwnPassword(form({ password: "senha-nova-bem-longa", confirm: "senha-diferente-1" })),
    ).rejects.toThrow(/REDIRECT \/trocar-senha\?error=/);
    await expect(actions.changeOwnPassword(form({ password: TEMP, confirm: TEMP }))).rejects.toThrow(/REDIRECT \/trocar-senha\?error=/);
  });
});

describe("signing in through the action (R21)", () => {
  it("gives the same message for a wrong password and an unknown e-mail", async () => {
    const actions = await import("@/app/actions");
    const wrong = await actions.signInWithPassword(form({ email: "ana@example.test", password: "senha-errada-aqui" })).catch((e) => String(e));
    const unknown = await actions.signInWithPassword(form({ email: "ninguem@example.test", password: "senha-errada-aqui" })).catch((e) => String(e));
    expect(wrong).toMatch(/REDIRECT \/entrar\?error=/);
    expect(wrong).toBe(unknown);
  });

  it("sends a volunteer with a temporary password to change it", async () => {
    const actions = await import("@/app/actions");
    await expect(actions.signInWithPassword(form({ email: "ANA@example.test", password: TEMP }))).rejects.toThrow(/REDIRECT \/trocar-senha/);
  });
});
