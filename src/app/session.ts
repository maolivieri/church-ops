import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import * as repo from "@/data/repo";
import { canEdit, type Leader, type Person } from "@/domain/access";

export const SESSION_COOKIE = "church_ops_session";

export const NO_PERMISSION = "Sem permissão.";

const to = (path: string, error: string) => `${path}?${new URLSearchParams({ error })}`;

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Whoever is signed in — leader or volunteer — or null for a visitor. */
export async function currentPerson(): Promise<Person | null> {
  const token = await sessionToken();
  if (!token) return null;
  return repo.personForSession(await getDb(), token, new Date());
}

/** The signed-in leader, or null (a volunteer is not a leader). */
export async function currentLeader(): Promise<Leader | null> {
  const person = await currentPerson();
  return person?.role === "leader" ? person : null;
}

/** For pages that visitors and leaders read: a signed-in volunteer is sent to
 *  their own schedule instead (R21), or to the password change first. */
export async function pageLeader(): Promise<Leader | null> {
  const person = await currentPerson();
  if (person?.role === "volunteer") {
    redirect(person.mustChangePassword ? "/trocar-senha" : to("/minhas-escalas", NO_PERMISSION));
  }
  return person;
}

/** Server-side gate for every action that changes data (R11, R21). */
export async function requireLeader(): Promise<Leader> {
  const person = await currentPerson();
  if (person?.role === "volunteer") {
    redirect(person.mustChangePassword ? "/trocar-senha" : to("/minhas-escalas", NO_PERMISSION));
  }
  if (!canEdit(person)) {
    redirect(to("/entrar", "Entre como líder para fazer alterações."));
  }
  return person;
}

/** Gate for the volunteer's own pages. Leaders have the same page; a visitor
 *  goes to sign in; a temporary password must be changed first. */
export async function requirePerson(): Promise<Person> {
  const person = await currentPerson();
  if (!person) redirect(to("/entrar", "Entre para ver suas escalas."));
  return person;
}
