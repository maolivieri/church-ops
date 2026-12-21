"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, isUniqueViolation } from "@/db/client";
import * as repo from "@/data/repo";
import { isDay } from "@/domain/dates";
import { ISSUE_LABEL } from "@/domain/schedule";
import { MAX_CHART_LENGTH } from "@/domain/chart";
import { inUseMessage, normalizeKey } from "@/domain/repertoire";
import { normalizeEmail } from "@/domain/access";
import { MAX_PASSWORD_LENGTH, passwordProblem } from "@/domain/password";
import { configFromFields, defaultSound, soundFromFields, soundWarnings } from "@/domain/sound";
import { appUrl, sendLoginLink } from "./mailer";
import { currentPerson, requireLeader, SESSION_COOKIE, sessionToken } from "./session";

const id = z.coerce.number().int().positive();
const name = z.string().trim().min(1).max(100);
const day = z.string().refine(isDay, "data inválida");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "horário inválido");

/** Redirect back with a message in the query string — forms work without JS. */
function back(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params)}`);
}

function parse<T>(schema: z.ZodType<T>, data: unknown, path: string): T {
  const r = schema.safeParse(data);
  if (!r.success) back(path, { error: r.error.issues.map((i) => i.message).join("; ") });
  return r.data;
}

export async function createMinistry(form: FormData) {
  await requireLeader();
  const input = parse(z.object({ name }), { name: form.get("name") }, "/ministries");
  try {
    await repo.createMinistry(await getDb(), input.name);
  } catch (err) {
    if (isUniqueViolation(err)) back("/ministries", { error: "Já existe um ministério com esse nome." });
    throw err;
  }
  revalidatePath("/ministries");
}

export async function createRole(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ ministryId: id, name, needed: z.coerce.number().int().min(1).max(20) }),
    { ministryId: form.get("ministryId"), name: form.get("name"), needed: form.get("needed") || 1 },
    "/ministries",
  );
  try {
    await repo.createRole(await getDb(), input.ministryId, input.name, input.needed);
  } catch (err) {
    if (isUniqueViolation(err)) back("/ministries", { error: "Essa função já existe neste ministério." });
    throw err;
  }
  revalidatePath("/ministries");
}

export async function createVolunteer(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ name, email: z.email().nullable(), roleIds: z.array(id) }),
    { name: form.get("name"), email: form.get("email") || null, roleIds: form.getAll("roleIds") },
    "/volunteers",
  );
  try {
    await repo.createVolunteer(await getDb(), input);
  } catch (err) {
    if (isUniqueViolation(err)) back("/volunteers", { error: "Já existe um voluntário com esse e-mail." });
    throw err;
  }
  revalidatePath("/volunteers");
}

export async function addUnavailability(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ volunteerId: id, date: day, note: z.string().trim().max(200).nullable() }),
    { volunteerId: form.get("volunteerId"), date: form.get("date"), note: form.get("note") || null },
    "/volunteers",
  );
  await repo.addUnavailability(await getDb(), input.volunteerId, input.date, input.note);
  revalidatePath("/volunteers");
}

export async function removeUnavailability(form: FormData) {
  await requireLeader();
  await repo.removeUnavailability(await getDb(), parse(id, form.get("id"), "/volunteers"));
  revalidatePath("/volunteers");
}

export async function createEvent(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ title: name, date: day, time }),
    { title: form.get("title"), date: form.get("date"), time: form.get("time") },
    "/events",
  );
  const event = await repo.createEvent(await getDb(), input);
  redirect(`/events/${event.id}`);
}

export async function deleteEvent(form: FormData) {
  await requireLeader();
  await repo.deleteEvent(await getDb(), parse(id, form.get("eventId"), "/events"));
  revalidatePath("/events");
  redirect("/events");
}

export async function assign(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  const path = `/events/${eventId}`;
  const input = parse(
    z.object({ roleId: id, volunteerId: id }),
    { roleId: form.get("roleId"), volunteerId: form.get("volunteerId") },
    path,
  );
  let warnings: string[];
  try {
    warnings = (await repo.assign(await getDb(), { eventId, ...input })).map((i) => ISSUE_LABEL[i.code]);
  } catch (err) {
    if (err instanceof repo.AssignmentError) {
      back(path, { error: err.issues.map((i) => ISSUE_LABEL[i.code]).join("; ") });
    }
    throw err;
  }
  revalidatePath(path);
  if (warnings.length) back(path, { warning: `Escalado com aviso: ${warnings.join("; ")}.` });
}

export async function unassign(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  await repo.unassign(await getDb(), parse(id, form.get("assignmentId"), `/events/${eventId}`));
  revalidatePath(`/events/${eventId}`);
}

// ── Songs and repertoire (R13–R16) ──────────────────────────────────────────

const musicalKey = z
  .string()
  .nullable()
  .transform((raw, ctx) => {
    const r = normalizeKey(raw);
    if (!r.ok) ctx.addIssue({ code: "custom", message: "Tom inválido. Use, por exemplo, G, F#, Bb ou Am." });
    return r.ok ? r.key : null;
  });

export async function createSong(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ title: z.string().trim().min(1).max(150), defaultKey: musicalKey }),
    { title: form.get("title"), defaultKey: String(form.get("defaultKey") ?? "") },
    "/songs",
  );
  try {
    await repo.createSong(await getDb(), input);
  } catch (err) {
    if (isUniqueViolation(err)) back("/songs", { error: "Já existe uma música com esse título." });
    throw err;
  }
  revalidatePath("/songs");
}

export async function saveSongChart(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({
      songId: id,
      chart: z
        .string()
        .max(MAX_CHART_LENGTH, "A cifra é grande demais (máximo de 20 mil caracteres).")
        .transform((s) => s.replace(/\r\n?/g, "\n").trimEnd())
        .transform((s) => (s.trim() === "" ? null : s)),
    }),
    { songId: form.get("songId"), chart: String(form.get("chart") ?? "") },
    "/songs",
  );
  await repo.setSongChart(await getDb(), input.songId, input.chart);
  revalidatePath("/songs");
  revalidatePath("/events", "layout");
}

export async function deleteSong(form: FormData) {
  await requireLeader();
  const songId = parse(id, form.get("songId"), "/songs");
  try {
    await repo.deleteSong(await getDb(), songId);
  } catch (err) {
    if (err instanceof repo.SongInUseError) back("/songs", { error: inUseMessage(err.events) });
    throw err;
  }
  revalidatePath("/songs");
}

export async function addSongToEvent(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  const path = `/events/${eventId}`;
  const input = parse(
    z.object({ songId: id, key: musicalKey }),
    { songId: form.get("songId"), key: String(form.get("key") ?? "") },
    path,
  );
  try {
    await repo.addToRepertoire(await getDb(), { eventId, ...input });
  } catch (err) {
    if (err instanceof repo.DuplicateSongError || isUniqueViolation(err)) {
      back(path, { error: "Esta música já está no repertório deste culto." });
    }
    throw err;
  }
  revalidatePath(path);
}

export async function moveSong(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  const path = `/events/${eventId}`;
  const input = parse(
    z.object({ itemId: id, direction: z.enum(["up", "down"]) }),
    { itemId: form.get("itemId"), direction: form.get("direction") },
    path,
  );
  await repo.moveInRepertoire(await getDb(), eventId, input.itemId, input.direction);
  revalidatePath(path);
}

export async function removeSongFromEvent(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  const path = `/events/${eventId}`;
  await repo.removeFromRepertoire(await getDb(), eventId, parse(id, form.get("itemId"), path));
  revalidatePath(path);
}

export async function setSongKey(form: FormData) {
  await requireLeader();
  const eventId = parse(id, form.get("eventId"), "/events");
  const path = `/events/${eventId}`;
  const input = parse(
    z.object({ itemId: id, key: musicalKey }),
    { itemId: form.get("itemId"), key: String(form.get("key") ?? "") },
    path,
  );
  await repo.setRepertoireKey(await getDb(), eventId, input.itemId, input.key);
  revalidatePath(path);
}

// ── Sound area (R18, R19) ───────────────────────────────────────────────────

/** One Save = one new version; the print settings stay as they are. Warnings
 *  are shown after saving and never block it (R18). */
export async function saveSound(form: FormData) {
  const leader = await requireLeader();
  const note = parse(z.string().trim().max(200, "A nota é longa demais (máximo de 200 caracteres)."), String(form.get("note") ?? ""), "/som");
  const db = await getDb();
  const cfg = ((await repo.getSoundVersion(db))?.data ?? defaultSound()).cfg;
  const r = soundFromFields((n) => String(form.get(n) ?? ""), cfg);
  if (!r.ok) back("/som", { error: r.errors.join(" ") });
  await repo.saveSoundVersion(db, { data: r.data, savedBy: leader.email, note, now: new Date() });
  revalidatePath("/som");
  const warnings = soundWarnings(r.data);
  back("/som", warnings.length ? { warning: `Versão salva, com ${warnings.length} aviso(s) no patch — veja a lista abaixo.` } : { info: "Versão salva." });
}

/** The print views save only their settings (label sizes, where input 1 sits),
 *  on top of the current channels, as a new version (R19). */
export async function saveSoundConfig(form: FormData) {
  const leader = await requireLeader();
  const path = `/som/${parse(z.enum(["mesa", "traseira"]), form.get("view"), "/som")}`;
  const db = await getDb();
  const data = (await repo.getSoundVersion(db))?.data ?? defaultSound();
  const r = configFromFields((n) => (form.has(n) ? String(form.get(n)) : null), data.cfg);
  if (!r.ok) back(path, { error: r.errors.join(" ") });
  await repo.saveSoundVersion(db, { data: { ...data, cfg: r.cfg }, savedBy: leader.email, note: "Medidas de impressão", now: new Date() });
  revalidatePath("/som", "layout");
  back(path, { info: "Medidas salvas em uma nova versão." });
}

/** Restoring copies an old version into a new one; nothing is deleted (R19). */
export async function restoreSound(form: FormData) {
  const leader = await requireLeader();
  const versionId = parse(id, form.get("versionId"), "/som");
  const restored = await repo.restoreSoundVersion(await getDb(), versionId, leader.email, new Date());
  if (!restored) back("/som", { error: "Essa versão não existe." });
  revalidatePath("/som");
  back("/som", { info: `Versão ${versionId} restaurada como uma nova versão.` });
}

// ── Public schedule link (R12) ──────────────────────────────────────────────

/** Make or renew the signed-in leader's own link; the old one stops working.
 *  Other leaders' links are not touched. */
export async function rotateShareLink() {
  const leader = await requireLeader();
  await repo.rotateShareLink(await getDb(), leader.id, new Date());
  revalidatePath("/events");
  back("/events", { info: "Link da escala atualizado. O link anterior deixou de funcionar." });
}

// ── Sign-in (R11) ───────────────────────────────────────────────────────────

/** Always answers the same, so the page never reveals who is a leader. */
export async function requestLogin(form: FormData) {
  const input = parse(z.object({ email: z.email() }), { email: String(form.get("email") ?? "").trim() }, "/entrar");
  try {
    const email = normalizeEmail(input.email);
    const token = await repo.requestLoginToken(await getDb(), email, new Date());
    if (token) {
      // Not awaited: the mail provider's latency must not tell a leader's
      // address from any other (the answer takes the same time).
      sendLoginLink(email, `${appUrl()}/entrar/confirmar?${new URLSearchParams({ token })}`).catch((err) =>
        console.error("could not send login link", err),
      );
    }
  } catch (err) {
    console.error("could not send login link", err);
  }
  back("/entrar", { info: "Se este e-mail é de um líder, enviamos um link para entrar. Ele vale por 15 minutos." });
}

async function setSessionCookie(session: { sessionToken: string; expiresAt: Date }) {
  (await cookies()).set(SESSION_COOKIE, session.sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl().startsWith("https://"),
    path: "/",
    expires: session.expiresAt,
  });
}

export async function confirmLogin(form: FormData) {
  const token = parse(z.string().min(1).max(200), form.get("token"), "/entrar");
  const session = await repo.consumeLoginToken(await getDb(), token, new Date());
  if (!session) {
    back("/entrar", { error: "Este link expirou ou já foi usado. Peça um novo abaixo." });
  }
  await setSessionCookie(session);
  redirect("/events");
}

// ── Password sign-in and volunteers' own page (R21) ─────────────────────────

/** The same message for an unknown e-mail, a wrong password and too many tries. */
const SIGN_IN_FAILED = "E-mail ou senha incorretos, ou muitas tentativas. Tente de novo em alguns minutos.";

export async function signInWithPassword(form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!z.email().safeParse(email).success || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    back("/entrar", { error: SIGN_IN_FAILED });
  }
  const session = await repo.signInWithPassword(await getDb(), email, password, new Date());
  if (!session) back("/entrar", { error: SIGN_IN_FAILED });
  await setSessionCookie(session);
  if (session.role === "leader") redirect("/events");
  redirect(session.mustChangePassword ? "/trocar-senha" : "/minhas-escalas");
}

const newPassword = z.string().superRefine((p, ctx) => {
  const problem = passwordProblem(p);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});

/** A leader types a temporary password for a volunteer, who must change it at
 *  the next sign-in. The password is never shown again. */
export async function setVolunteerPassword(form: FormData) {
  await requireLeader();
  const input = parse(
    z.object({ volunteerId: id, password: newPassword }),
    { volunteerId: form.get("volunteerId"), password: String(form.get("password") ?? "") },
    "/volunteers",
  );
  const result = await repo.setTemporaryPassword(await getDb(), input.volunteerId, input.password);
  if (result === "not-found") back("/volunteers", { error: "Voluntário não encontrado." });
  if (result === "no-email") back("/volunteers", { error: "Cadastre o e-mail do voluntário antes de definir uma senha." });
  if (result === "is-leader") back("/volunteers", { error: "Essa pessoa é líder: a senha dela é definida pelo script db:set-password." });
  back("/volunteers", { info: "Senha provisória definida. A pessoa deverá trocá-la ao entrar." });
}

/** A volunteer chooses their own password (forced after a temporary one). */
export async function changeOwnPassword(form: FormData) {
  const person = await currentPerson();
  const token = await sessionToken();
  if (!person || person.role !== "volunteer" || !token) back("/entrar", { error: "Entre para trocar a senha." });
  const input = parse(
    z
      .object({ password: newPassword, confirm: z.string() })
      .refine((v) => v.password === v.confirm, { message: "As senhas não são iguais.", path: ["confirm"] }),
    { password: String(form.get("password") ?? ""), confirm: String(form.get("confirm") ?? "") },
    "/trocar-senha",
  );
  const result = await repo.changeVolunteerPassword(await getDb(), person.id, token, input.password);
  if (result === "same") back("/trocar-senha", { error: "Escolha uma senha diferente da atual." });
  redirect("/minhas-escalas");
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await repo.endSession(await getDb(), token);
  jar.delete(SESSION_COOKIE);
  redirect("/events");
}
