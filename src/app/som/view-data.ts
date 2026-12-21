import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSoundVersion } from "@/data/repo";
import { defaultSound, type SoundData } from "@/domain/sound";
import { pageLeader } from "../session";

/** The current sound data for a print view; anyone but a leader is sent away (R20). */
export async function soundForLeader(): Promise<SoundData> {
  if (!(await pageLeader())) redirect(`/entrar?${new URLSearchParams({ error: "Entre como líder para abrir a área de som." })}`);
  return (await getSoundVersion(await getDb()))?.data ?? defaultSound();
}
