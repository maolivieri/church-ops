import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import * as repo from "@/data/repo";
import { canEdit, type Leader } from "@/domain/access";

export const SESSION_COOKIE = "church_ops_session";

/** The signed-in leader, or null for a visitor. */
export async function currentLeader(): Promise<Leader | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return repo.leaderForSession(await getDb(), token, new Date());
}

/** Server-side gate for every action that changes data (R11). */
export async function requireLeader(): Promise<Leader> {
  const leader = await currentLeader();
  if (!canEdit(leader)) {
    redirect(`/entrar?${new URLSearchParams({ error: "Entre como líder para fazer alterações." })}`);
  }
  return leader;
}
