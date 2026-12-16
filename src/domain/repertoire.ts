/**
 * Songs and the repertoire of an event (R13–R16). Pure functions.
 */

/** Title as compared for uniqueness: trimmed, lower-case, no accents, single spaces. */
export function titleKey(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const KEY_RE = /^[A-G](#|b)?m?$/;

/** A musical key such as G, F#, Bb, Am. Empty means "none". */
export function normalizeKey(raw: string | null | undefined): { ok: true; key: string | null } | { ok: false } {
  const s = (raw ?? "").trim();
  if (s === "") return { ok: true, key: null };
  const key = s[0].toUpperCase() + s.slice(1);
  return KEY_RE.test(key) ? { ok: true, key } : { ok: false };
}

export interface RepertoireItem {
  id: number;
  songId: number;
  position: number;
}

/** R15: a song may appear only once in an event's repertoire. */
export function isInRepertoire(items: { songId: number }[], songId: number): boolean {
  return items.some((i) => i.songId === songId);
}

/** Position for a song added at the end (1-based). */
export function nextPosition(items: { position: number }[]): number {
  return items.reduce((max, i) => Math.max(max, i.position), 0) + 1;
}

/** Item ids in order, after moving `id` one place up or down. Unchanged at the edges. */
export function move(items: RepertoireItem[], id: number, direction: "up" | "down"): number[] {
  const ids = [...items].sort((a, b) => a.position - b.position).map((i) => i.id);
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

/** Item ids in order, without `id` — callers renumber 1, 2, 3… from this list. */
export function without(items: RepertoireItem[], id: number): number[] {
  return [...items]
    .sort((a, b) => a.position - b.position)
    .map((i) => i.id)
    .filter((i) => i !== id);
}

/** Message for a song that cannot be removed because events use it (R16). */
export function inUseMessage(events: number): string {
  return events === 1
    ? "Esta música está em 1 culto. Remova-a do repertório antes de excluí-la."
    : `Esta música está em ${events} cultos. Remova-a dos repertórios antes de excluí-la.`;
}
