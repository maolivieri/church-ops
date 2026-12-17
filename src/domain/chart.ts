/**
 * Chord charts and transposition (R17). Pure functions.
 *
 * A chart is plain text. A line is a chord line when every token on it is a
 * chord (or a bar/repeat mark); only those lines are changed, so lyrics keep
 * words such as "A paz" or "Em casa" untouched. See ADR 0005.
 */
import { normalizeKey } from "./repertoire";

export const MAX_CHART_LENGTH = 20000;

const SHARPS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const NATURAL: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const FLAT_MAJOR = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb"]);
const FLAT_MINOR = new Set(["D", "G", "C", "F", "Bb", "Eb"]);

/** Semitone (0–11) of a note name such as "F#" or "Bb". */
function semitone(note: string): number {
  const shift = note[1] === "#" ? 1 : note[1] === "b" ? -1 : 0;
  return (NATURAL[note[0]] + shift + 12) % 12;
}

/** Root note and minor flag of a key such as "Bbm", or null when invalid/empty. */
function parseKey(key: string | null | undefined): { root: string; minor: boolean } | null {
  const r = normalizeKey(key);
  if (!r.ok || r.key === null) return null;
  const minor = r.key.endsWith("m");
  return { root: minor ? r.key.slice(0, -1) : r.key, minor };
}

/** Whether chords in this key are written with flats (F, Bb, Dm…) or sharps. */
function usesFlats(k: { root: string; minor: boolean }): boolean {
  if (k.root.includes("b")) return true;
  if (k.root.includes("#")) return false;
  return k.minor ? FLAT_MINOR.has(k.root) : FLAT_MAJOR.has(k.root);
}

const CHORD_RE = /^([A-G][#b]?)((?:maj|min|dim|aug|sus|add|m|M|\d+|[#b+\-°ø()])*)(?:\/([A-G][#b]?))?$/;
const MARKS = /^(?:\|+|-|–|—|\/|\.|:|x\d+|\d+x|N\.?C\.?)$/;

/** Lines where every token is a chord or a mark, with at least one chord. */
function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  let chords = 0;
  for (const t of tokens) {
    if (CHORD_RE.test(t)) chords++;
    else if (!MARKS.test(t)) return false;
  }
  return chords > 0;
}

function shiftChord(token: string, steps: number, names: string[]): string {
  const m = CHORD_RE.exec(token);
  if (!m) return token;
  const [, root, quality, bass] = m;
  const out = names[(semitone(root) + steps) % 12] + quality;
  return bass ? `${out}/${names[(semitone(bass) + steps) % 12]}` : out;
}

/** Transpose one chord line, keeping chords over the same syllables where the
 *  new spelling allows (extra width eats the spaces that follow). */
function transposeLine(line: string, steps: number, names: string[]): string {
  let out = "";
  let last = 0;
  for (const m of line.matchAll(/\S+/g)) {
    const start = m.index ?? 0;
    const gap = line.slice(last, start);
    // Keep the original column when we ran wide, but always leave one space.
    const room = start - out.length;
    out += gap.length > 0 && room < gap.length ? " ".repeat(Math.max(1, room)) : gap;
    out += shiftChord(m[0], steps, names);
    last = start + m[0].length;
  }
  return out + line.slice(last);
}

/**
 * Chart text moved from `fromKey` to `toKey`. Unchanged when either key is
 * missing or invalid. Accidentals follow `toKey`.
 */
export function transposeChart(chart: string, fromKey: string | null | undefined, toKey: string | null | undefined): string {
  const from = parseKey(fromKey);
  const to = parseKey(toKey);
  if (!from || !to) return chart;
  const steps = (semitone(to.root) - semitone(from.root) + 12) % 12;
  if (steps === 0) return chart;
  const names = usesFlats(to) ? FLATS : SHARPS;
  return chart
    .split("\n")
    .map((line) => (isChordLine(line) ? transposeLine(line, steps, names) : line))
    .join("\n");
}

export interface ShownChart {
  text: string;
  /** pt-BR notice when the chart could not be transposed. */
  warning: string | null;
}

/** What to show for a song at an event (R17); null when it has no chart. */
export function chartForEvent(
  chart: string | null | undefined,
  defaultKey: string | null | undefined,
  eventKey: string | null | undefined,
): ShownChart | null {
  if (!chart || chart.trim() === "") return null;
  if (!parseKey(defaultKey)) {
    return { text: chart, warning: "Cadastre o tom da música para transpor a cifra." };
  }
  if (!parseKey(eventKey)) {
    return { text: chart, warning: "Este culto não tem tom para a música; a cifra está no tom cadastrado." };
  }
  return { text: transposeChart(chart, defaultKey, eventKey), warning: null };
}
