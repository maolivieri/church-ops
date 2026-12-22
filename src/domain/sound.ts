/**
 * Sound area ("Som"): the desk patch, the stage snakes ("medusas") and the
 * console strip labels. Pure functions, no I/O (R18, R19).
 *
 * A version is a full snapshot of `SoundData`; the label settings are part of
 * it, so one Save = one version.
 */
import { z } from "zod";

export const FADERS = 30;
export const MIXES = 14;
export const FX_COUNT = 4;
export const MATRIXES = 4;
/** The label page is A4 landscape with this margin on every side. */
export const PAGE_MARGIN_MM = 10;
export const A4_LANDSCAPE_WIDTH_MM = 297;
/** Height of the thin microphone-colour stripe at the top of a cell. */
export const STRIPE_MM = 1.8;
/** The gap on the desk sits between these two faders. */
export const GAP_AFTER_FADER = 16;

/** Microphone colours: name → hex. An empty colour means no stripe. */
export const MIC_COLORS = {
  rosa: "#f06595",
  verde: "#40c057",
  amarelo: "#fcc419",
  azul: "#339af0",
  vermelho: "#fa5252",
  laranja: "#ff922b",
  roxo: "#845ef7",
  branco: "#ffffff",
  preto: "#212529",
} as const;
export type MicColor = keyof typeof MIC_COLORS;
const micColor = z.union([z.literal(""), z.enum(Object.keys(MIC_COLORS) as [MicColor, ...MicColor[]])]);

const text = (max: number) => z.string().trim().max(max);

const side = z.object({
  /** Channel name on the strip, e.g. "Violão". */
  n: text(60),
  /** Person or detail, e.g. who plays. */
  t: text(60),
  cor: micColor,
  /** Desk input: free text ("5", "ST1-2", "FX1"). */
  in: text(12),
  /** Snake connector, e.g. "05E" (input 05, left snake). */
  con: text(12),
});
export type Side = z.infer<typeof side>;

const fader = z.object({ a: side, b: side, same: z.boolean() });
export type Fader = z.infer<typeof fader>;

/** Light backgrounds a snake's connectors can have. An empty one means none. */
export const SNAKE_COLORS = {
  rosa: "#ffdce8",
  azul: "#cfe8ff",
  verde: "#d3f9d8",
  amarelo: "#fff3bf",
  roxo: "#e5dbff",
} as const;
export type SnakeColor = keyof typeof SNAKE_COLORS;
const snakeColor = z.union([z.literal(""), z.enum(Object.keys(SNAKE_COLORS) as [SnakeColor, ...SnakeColor[]])]);

const snake = z.object({
  nome: text(60),
  in: z.number().int().min(0).max(48),
  out: z.number().int().min(0).max(16),
  /** Dead inputs, comma separated: "01, 02, 10". */
  off: text(100),
});

/** Where desk input 1 sits when you look at the back of the desk. */
export const INPUT1_CORNERS = {
  "cima-esquerda": "Em cima, à esquerda",
  "cima-direita": "Em cima, à direita",
  "baixo-esquerda": "Embaixo, à esquerda",
  "baixo-direita": "Embaixo, à direita",
} as const;
export type Input1Corner = keyof typeof INPUT1_CORNERS;

const cfgSchema = z.object({
  /** Distance between faders (cell width), mm. */
  w: z.number().min(10).max(60),
  /** Cell height, mm. */
  h: z.number().min(10).max(60),
  /** Font size of line 1 and line 2, pt. */
  f1: z.number().min(4).max(20),
  f2: z.number().min(3).max(20),
  /** Printer correction, %. 100 = none. */
  k: z.number().min(50).max(150),
  /** Space on the desk between faders 16 and 17, mm. */
  gap: z.number().min(0).max(100),
  /** Versions saved before the back-panel drawing do not have it. */
  in1: z.enum(Object.keys(INPUT1_CORNERS) as [Input1Corner, ...Input1Corner[]]).default("cima-esquerda"),
});
export type SoundConfig = z.infer<typeof cfgSchema>;

export const soundSchema = z.object({
  cfg: cfgSchema,
  faders: z.array(fader).length(FADERS),
  mixes: z.array(z.object({ nome: text(60) })).length(MIXES),
  /** Snake outputs (AUX): where each mix comes out. Rows can be added. */
  saidas: z.array(z.object({ con: text(12), nome: text(60), origem: text(30) })).max(40),
  fx: z.array(z.object({ zona: text(40), tipo: text(60), quem: text(100) })).length(FX_COUNT),
  mtx: z.array(z.object({ uso: text(100) })).length(MATRIXES),
  medusas: z.object({
    // The colour has a default: versions saved before it existed do not have it.
    E: snake.extend({ cor: snakeColor.default("") }),
    D: snake.extend({ cor: snakeColor.default("rosa") }),
  }),
});
export type SoundData = z.infer<typeof soundSchema>;
export type MedusaId = "E" | "D";
export const MEDUSAS: readonly MedusaId[] = ["E", "D"];

/** Background of a snake (hex), or null for none. */
export function snakeHex(data: SoundData, id: MedusaId): string | null {
  const { cor } = data.medusas[id];
  return cor ? SNAKE_COLORS[cor] : null;
}

/** The background for a connector ("05D", "AUX1D"): the colour chosen for its
 *  snake, so `01E` and `01D` are told apart at a glance. */
export function connectorColor(data: SoundData, connector: string): string | null {
  const id = MEDUSAS.find((m) => connector.endsWith(m));
  return id ? snakeHex(data, id) : null;
}

/** "Rosa = Medusa direita", for the snakes that have a colour; "" when none has. */
export function snakeLegend(data: SoundData): string {
  return MEDUSAS.filter((id) => data.medusas[id].cor)
    .map((id) => {
      const { cor, nome } = data.medusas[id];
      return `${cor.charAt(0).toUpperCase()}${cor.slice(1)} = ${nome || `Medusa ${id}`}`;
    })
    .join(" · ");
}

const emptySide = (): Side => ({ n: "", t: "", cor: "", in: "", con: "" });

/** What a church starts with: nothing filled in, fixed quantities. */
export function defaultSound(): SoundData {
  return {
    cfg: { w: 26, h: 32, f1: 9, f2: 6.5, k: 100, gap: 20, in1: "cima-esquerda" },
    faders: Array.from({ length: FADERS }, () => ({ a: emptySide(), b: emptySide(), same: false })),
    mixes: Array.from({ length: MIXES }, () => ({ nome: "" })),
    saidas: [],
    fx: Array.from({ length: FX_COUNT }, () => ({ zona: "", tipo: "", quem: "" })),
    mtx: Array.from({ length: MATRIXES }, () => ({ uso: "" })),
    medusas: {
      E: { nome: "Medusa esquerda", in: 20, out: 4, off: "", cor: "" },
      D: { nome: "Medusa direita", in: 20, out: 8, off: "", cor: "rosa" },
    },
  };
}

/** The B side a fader really has: with "A = B" it is the A side. */
export const sideB = (f: Fader): Side => (f.same ? f.a : f.b);

// ── Form ⇄ snapshot ─────────────────────────────────────────────────────────

/** Field names used by the editor form, shared with the page. */
export const field = {
  cfg: (k: keyof SoundConfig) => `cfg.${k}`,
  fader: (i: number, part: "a" | "b" | "same", k?: keyof Side) => (part === "same" ? `f${i}.same` : `f${i}.${part}.${k}`),
  mix: (i: number) => `m${i}`,
  fx: (i: number, k: "zona" | "tipo" | "quem") => `fx${i}.${k}`,
  mtx: (i: number) => `mtx${i}`,
  medusa: (m: MedusaId, k: "nome" | "in" | "out" | "off" | "cor") => `med.${m}.${k}`,
  saida: (i: number, k: "con" | "nome" | "origem") => `out${i}.${k}`,
};

/** Rows of snake outputs the form offers: existing ones plus blanks to fill. */
export const EXTRA_OUTPUT_ROWS = 3;
const MAX_OUTPUT_ROWS = 40;

/**
 * Build a snapshot from the editor's form fields and validate it. Empty output
 * rows are dropped. The print settings (`cfg`) are edited on the print views,
 * so they come from the current version. Returns the issues as readable
 * messages on failure.
 */
export function soundFromFields(get: (name: string) => string, cfg: SoundConfig): { ok: true; data: SoundData } | { ok: false; errors: string[] } {
  const str = (n: string) => get(n);
  const num = (n: string) => (str(n).trim() === "" ? NaN : Number(str(n).replace(",", ".")));
  const readSide = (p: string): Side => ({
    n: str(`${p}.n`),
    t: str(`${p}.t`),
    cor: str(`${p}.cor`) as Side["cor"],
    in: str(`${p}.in`),
    con: str(`${p}.con`).toUpperCase(),
  });
  const faders: Fader[] = Array.from({ length: FADERS }, (_, i) => {
    const a = readSide(`f${i}.a`);
    const same = str(field.fader(i, "same")) === "on";
    return { a, same, b: same ? { ...a } : readSide(`f${i}.b`) };
  });
  const saidas = Array.from({ length: MAX_OUTPUT_ROWS }, (_, i) => ({
    con: str(field.saida(i, "con")).toUpperCase(),
    nome: str(field.saida(i, "nome")),
    origem: str(field.saida(i, "origem")),
  })).filter((s) => [s.con, s.nome, s.origem].some((v) => v.trim() !== ""));
  const snakeOf = (m: MedusaId) => ({
    nome: str(field.medusa(m, "nome")),
    in: num(field.medusa(m, "in")),
    out: num(field.medusa(m, "out")),
    off: str(field.medusa(m, "off")),
    cor: str(field.medusa(m, "cor")) as SnakeColor | "",
  });
  const candidate = {
    cfg,
    faders,
    mixes: Array.from({ length: MIXES }, (_, i) => ({ nome: str(field.mix(i)) })),
    saidas,
    fx: Array.from({ length: FX_COUNT }, (_, i) => ({
      zona: str(field.fx(i, "zona")),
      tipo: str(field.fx(i, "tipo")),
      quem: str(field.fx(i, "quem")),
    })),
    mtx: Array.from({ length: MATRIXES }, (_, i) => ({ uso: str(field.mtx(i)) })),
    medusas: { E: snakeOf("E"), D: snakeOf("D") },
  };
  const r = soundSchema.safeParse(candidate);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, errors: [...new Set(r.error.issues.map(issueMessage))] };
}

/**
 * Print settings from a form or a query string, on top of `base`: a field that
 * was not sent (null) keeps its current value.
 */
export function configFromFields(get: (name: string) => string | null, base: SoundConfig): { ok: true; cfg: SoundConfig } | { ok: false; errors: string[] } {
  const num = (k: Exclude<keyof SoundConfig, "in1">) => {
    const v = get(field.cfg(k));
    if (v === null) return base[k];
    return v.trim() === "" ? NaN : Number(v.replace(",", "."));
  };
  const r = cfgSchema.safeParse({ w: num("w"), h: num("h"), f1: num("f1"), f2: num("f2"), k: num("k"), gap: num("gap"), in1: get(field.cfg("in1")) ?? base.in1 });
  if (r.success) return { ok: true, cfg: r.data };
  return { ok: false, errors: [...new Set(r.error.issues.map((i) => issueMessage({ ...i, path: ["cfg", ...i.path] })))] };
}

function issueMessage(issue: z.core.$ZodIssue): string {
  const [head, ...rest] = issue.path;
  if (head === "cfg") {
    const labels: Record<string, string> = {
      w: "Distância entre faders",
      h: "Altura",
      f1: "Fonte da linha 1",
      f2: "Fonte da linha 2",
      k: "Correção da impressora",
      gap: "Vão entre os faders 16 e 17",
      in1: "Posição da entrada 1",
    };
    return `${labels[String(rest[0])] ?? "Configuração"}: valor inválido ou fora do limite.`;
  }
  if (head === "medusas" && rest[1] === "cor") return "Medusa: cor inválida.";
  if (head === "medusas") return "Medusa: número de entradas (0–48) ou saídas (0–16) inválido, ou texto longo demais.";
  return "Algum texto é longo demais ou tem valor inválido.";
}

// ── Label geometry (the one place the millimetres are decided) ──────────────

export interface CellSize {
  /** Cell width and height with the printer correction applied, mm. */
  w: number;
  h: number;
  /** Colour stripe height, mm. */
  stripe: number;
  /** Space between faders 16 and 17, mm. */
  gap: number;
  f1: number;
  f2: number;
  /** The correction as a factor (1.02 = 102 %). */
  k: number;
}

/** Real printed sizes: every length in the configuration times the correction. */
export function cellSize(cfg: SoundData["cfg"]): CellSize {
  const k = cfg.k / 100;
  return { w: cfg.w * k, h: cfg.h * k, stripe: STRIPE_MM * k, gap: cfg.gap * k, f1: cfg.f1 * k, f2: cfg.f2 * k, k };
}

/** A piece of tape on the page: faders `from`..`to`; `gapAfter` is set when the
 *  desk gap (between 16 and 17) falls inside the piece. */
export interface TapePiece {
  from: number;
  to: number;
  gapAfter: number | null;
}

/**
 * Cut the 30-fader tape into pieces that fit an A4 landscape page.
 * Everything in one piece (gap included) when it fits; otherwise the tape is
 * cut at the gap, and each half is cut again only if it is still too wide.
 */
export function tapePieces(cfg: SoundData["cfg"], pageWidth = A4_LANDSCAPE_WIDTH_MM, margin = PAGE_MARGIN_MM): TapePiece[] {
  const { w, gap } = cellSize(cfg);
  const usable = pageWidth - 2 * margin;
  // Small tolerance so 10 × 27.7 mm on 277 mm is not lost to float error.
  const fits = (cells: number, withGap: boolean) => cells * w + (withGap ? gap : 0) <= usable + 1e-9;
  if (fits(FADERS, true)) return [{ from: 1, to: FADERS, gapAfter: GAP_AFTER_FADER }];

  const perPiece = Math.max(1, Math.floor((usable + 1e-9) / w));
  const pieces: TapePiece[] = [];
  for (const [first, last] of [[1, GAP_AFTER_FADER], [GAP_AFTER_FADER + 1, FADERS]] as const) {
    for (let from = first; from <= last; from += perPiece) {
      pieces.push({ from, to: Math.min(last, from + perPiece - 1), gapAfter: null });
    }
  }
  return pieces;
}

/** Position of fader `n` (1-based) inside a piece, mm from the piece's left edge. */
export function cellX(piece: TapePiece, n: number, cfg: SoundData["cfg"]): number {
  const { w, gap } = cellSize(cfg);
  const afterGap = piece.gapAfter !== null && n > piece.gapAfter ? gap : 0;
  return (n - piece.from) * w + afterGap;
}

// ── Warnings (R18) ──────────────────────────────────────────────────────────

const CONNECTOR = /^(\d{2})([A-Z])$/;
const OUTPUT_CONNECTOR = /^AUX(\d{1,2})([A-Z])$/;

/** "01, 2, 10" → ["01", "02", "10"]. */
export function offInputs(off: string): string[] {
  return off
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => (/^\d+$/.test(x) ? x.padStart(2, "0") : x));
}

/**
 * Patch conflicts a leader should look at. They never block saving.
 * - the same connector on channels with different desk inputs;
 * - the same desk input with different connectors;
 * - a connector marked inactive that is in use;
 * - a connector the snake does not have.
 */
export function soundWarnings(data: SoundData): string[] {
  const warnings: string[] = [];
  const used: { fader: number; page: "A" | "B"; side: Side }[] = [];
  data.faders.forEach((f, i) => {
    used.push({ fader: i + 1, page: "A", side: f.a });
    if (!f.same) used.push({ fader: i + 1, page: "B", side: f.b });
  });
  const where = (u: { fader: number; page: "A" | "B" }) => `fader ${u.fader}${u.page}`;
  const add = (w: string) => {
    if (!warnings.includes(w)) warnings.push(w);
  };

  const byConnector = new Map<string, typeof used>();
  const byInput = new Map<string, typeof used>();
  for (const u of used) {
    if (u.side.con) byConnector.set(u.side.con, [...(byConnector.get(u.side.con) ?? []), u]);
    if (u.side.in) byInput.set(u.side.in, [...(byInput.get(u.side.in) ?? []), u]);
  }

  for (const [con, list] of byConnector) {
    const inputs = new Set(list.map((u) => u.side.in));
    if (inputs.size > 1) {
      add(`O conector ${con} está em canais diferentes (${list.map(where).join(", ")}).`);
    }
  }
  for (const [input, list] of byInput) {
    const cons = new Set(list.map((u) => u.side.con).filter(Boolean));
    if (cons.size > 1) {
      add(`A entrada ${input} da mesa tem mais de um conector (${[...cons].join(", ")}).`);
    }
  }

  const check = (con: string, label: string, kind: "in" | "out") => {
    const m = kind === "in" ? CONNECTOR.exec(con) : OUTPUT_CONNECTOR.exec(con);
    const snake = m && (m[2] === "E" || m[2] === "D") ? data.medusas[m[2]] : null;
    if (!m || !snake) {
      add(`O conector ${con} (${label}) não existe na medusa.`);
      return;
    }
    const n = Number(m[1]);
    const limit = kind === "in" ? snake.in : snake.out;
    if (n < 1 || n > limit) {
      add(`O conector ${con} (${label}) não existe na medusa: ${snake.nome || m[2]} tem ${limit} ${kind === "in" ? "entradas" : "saídas"}.`);
    } else if (kind === "in" && offInputs(snake.off).includes(String(n).padStart(2, "0"))) {
      add(`O conector ${con} (${label}) está marcado como inativo na medusa.`);
    }
  };
  for (const [con, list] of byConnector) check(con, list.map(where).join(", "), "in");
  for (const s of data.saidas) if (s.con) check(s.con, `saída ${s.nome || "sem nome"}`, "out");

  return warnings;
}

// ── Snake grid (used by the patch page and PDF) ─────────────────────────────

export interface SnakeCell {
  connector: string;
  kind: "in" | "out" | "off";
  /** Channel name (inputs) or output name. */
  name: string;
  /** "IN 5" for inputs, the origin ("Mix 2") for outputs. */
  to: string;
}

/** Every connector of one snake in the order they sit on it: inputs, then AUX outputs. */
export function snakeCells(data: SoundData, id: MedusaId): SnakeCell[] {
  const snake = data.medusas[id];
  const off = offInputs(snake.off);
  const byConnector = new Map<string, { n: string; in: string }>();
  for (const f of data.faders) for (const s of [f.a, sideB(f)]) if (s.con && !byConnector.has(s.con)) byConnector.set(s.con, { n: s.n, in: s.in });
  const cells: SnakeCell[] = [];
  for (let i = 1; i <= snake.in; i++) {
    const connector = `${String(i).padStart(2, "0")}${id}`;
    const used = byConnector.get(connector);
    cells.push({
      connector,
      kind: off.includes(String(i).padStart(2, "0")) ? "off" : "in",
      name: used?.n ?? "",
      to: used?.in ? `IN ${used.in}` : "",
    });
  }
  for (let a = 1; a <= snake.out; a++) {
    const connector = `AUX${a}${id}`;
    const out = data.saidas.find((s) => s.con === connector);
    cells.push({ connector, kind: "out", name: out?.nome ?? "", to: out?.origem ?? "" });
  }
  return cells;
}

/** A desk input as people say it: "5" → "IN 5"; "ST1-2" and "FX1" stay as they are. */
export const inputLabel = (input: string): string => (/^\d+$/.test(input) ? `IN ${input}` : input);

/** Connectors in one row of a snake box. */
export const SNAKE_COLUMNS = 6;

/** The snake as it looks from the front (cable at the bottom): rows of six. */
export function snakeRows(data: SoundData, id: MedusaId): SnakeCell[][] {
  const cells = snakeCells(data, id);
  return Array.from({ length: Math.ceil(cells.length / SNAKE_COLUMNS) }, (_, r) => cells.slice(r * SNAKE_COLUMNS, (r + 1) * SNAKE_COLUMNS));
}

/** The same desk and snakes with nothing patched: the blank templates. */
export function withoutPatch(data: SoundData): SoundData {
  return { ...defaultSound(), cfg: data.cfg, medusas: data.medusas };
}

/** The back of the desk, as seen from behind: two rows of 16 inputs, laid out
 *  from the corner where input 1 sits. */
export function rearRows(data: SoundData): { input: string; connector: string }[][] {
  const inputs = deskInputs(data).map(({ input, connector }) => ({ input, connector }));
  const rows = [inputs.slice(0, 16), inputs.slice(16)];
  if (data.cfg.in1.endsWith("direita")) rows.forEach((r) => r.reverse());
  return data.cfg.in1.startsWith("baixo") ? rows.reverse() : rows;
}

/** Desk inputs 1..32 with the connector and channel names that feed them. */
export function deskInputs(data: SoundData): { input: string; connector: string; names: string[] }[] {
  const map = new Map<string, { connector: string; names: string[] }>();
  for (const f of data.faders) {
    for (const s of [f.a, sideB(f)]) {
      if (!s.in) continue;
      const x = map.get(s.in) ?? { connector: "", names: [] };
      if (s.con) x.connector = s.con;
      if (s.n && !x.names.includes(s.n)) x.names.push(s.n);
      map.set(s.in, x);
    }
  }
  return Array.from({ length: 32 }, (_, i) => {
    const x = map.get(String(i + 1));
    return { input: String(i + 1), connector: x?.connector ?? "", names: x?.names ?? [] };
  });
}

/** Outputs (AUX connectors) that carry a given mix, for the general sheet. */
export function outputsOfMix(data: SoundData, mix: number): string[] {
  return data.saidas.filter((s) => s.origem.trim().toLowerCase() === `mix ${mix}`).map((s) => s.con);
}

/** "dd/mm/aaaa" in São Paulo time, for the version footer. */
export function formatVersionDate(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}
