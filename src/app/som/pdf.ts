/**
 * Draws the sound-area PDFs with jsPDF, in millimetres. Which sizes go on the
 * paper is decided in `src/domain/sound.ts` (`cellSize`, `tapePieces`); this
 * file only turns them into lines and text. Fonts are the standard Helvetica,
 * which covers Portuguese accents.
 */
import { jsPDF } from "jspdf";
import {
  FADERS,
  MEDUSAS,
  MIC_COLORS,
  PAGE_MARGIN_MM,
  cellSize,
  cellX,
  connectorColor,
  inputLabel,
  outputsOfMix,
  rearRows,
  sideB,
  snakeHex,
  snakeLegend,
  snakeRows,
  tapePieces,
  withoutPatch,
  type Fader,
  type MedusaId,
  type Side,
  type SoundData,
} from "@/domain/sound";

export const PDF_KINDS = [
  "etiqueta",
  "calibracao",
  "modelo-etiqueta",
  "modelo-etiqueta-ab",
  "medusas",
  "modelo-medusas",
  "traseira",
  "modelo-traseira",
  "resumo",
] as const;
export type PdfKind = (typeof PDF_KINDS)[number];

export const isPdfKind = (s: string): s is PdfKind => (PDF_KINDS as readonly string[]).includes(s);

const PT = 0.3528; // mm per point

/** Standard PDF fonts have no arrows or long dashes. */
const fix = (t: string) => t.replace(/[–—]/g, "-").replace(/←/g, "<-").replace(/→/g, "->");

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function newDoc(orientation: "portrait" | "landscape") {
  return new jsPDF({ orientation, unit: "mm", format: "a4" });
}

function title(doc: jsPDF, t: string, sub?: string) {
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(0).text(fix(t), 10, 14);
  if (sub) doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(90).text(fix(sub), 10, 19).setTextColor(0);
}

interface Col {
  t: string;
  w: number;
}

/** A simple table with wrapped text; `maxLines` cuts very long cells with "...". */
function table(
  doc: jsPDF,
  x: number,
  y0: number,
  cols: Col[],
  rows: string[][],
  o: { fs?: number; bold0?: boolean; maxLines?: number; fill?: (value: string, col: number) => string | null } = {},
): number {
  const fs = o.fs ?? 8;
  const lh = fs * PT * 1.2;
  const pageH = 287;
  let y = y0;
  doc.setLineWidth(0.2).setDrawColor(120);
  const head = () => {
    let cx = x;
    doc.setFont("helvetica", "bold").setFontSize(fs);
    const h = lh + 2;
    for (const c of cols) {
      doc.setFillColor(235, 235, 235).rect(cx, y, c.w, h, "FD");
      doc.text(fix(c.t), cx + 1, y + 1, { baseline: "top" });
      cx += c.w;
    }
    y += h;
  };
  head();
  doc.setFont("helvetica", "normal");
  for (const r of rows) {
    doc.setFontSize(fs);
    const cells = r.map((v, i) => {
      const lines = doc.splitTextToSize(fix(v), cols[i].w - 2) as string[];
      if (!o.maxLines || lines.length <= o.maxLines) return lines;
      const kept = lines.slice(0, o.maxLines);
      return [...kept.slice(0, -1), `${kept[kept.length - 1].slice(0, -3).trimEnd()}...`];
    });
    const h = Math.max(...cells.map((c) => c.length)) * lh + 2;
    if (y + h > pageH) {
      doc.addPage();
      y = 12;
      head();
      doc.setFont("helvetica", "normal");
    }
    let cx = x;
    cells.forEach((c, i) => {
      const color = o.fill?.(r[i], i);
      if (color) doc.setFillColor(...rgb(color)).rect(cx, y, cols[i].w, h, "FD");
      else doc.rect(cx, y, cols[i].w, h);
      if (o.bold0 && i === 0) doc.setFont("helvetica", "bold");
      doc.text(c, cx + 1, y + 1, { baseline: "top" });
      doc.setFont("helvetica", "normal");
      cx += cols[i].w;
    });
    y += h;
  }
  return y;
}

// ── 1. Desk label ───────────────────────────────────────────────────────────

type LabelMode = "full" | "blank" | "blankAB";

function drawLabels(doc: jsPDF, data: SoundData, mode: LabelMode) {
  const size = cellSize(data.cfg);
  const blank = mode !== "full";

  /** One half (or the whole) of a cell. */
  const half = (x: number, y: number, h: number, s: Side, n: number, tag: string) => {
    const stripe = s.cor ? size.stripe : 0;
    if (s.cor) doc.setFillColor(...rgb(MIC_COLORS[s.cor])).rect(x, y, size.w, size.stripe, "F");
    const top = y + stripe;
    const avail = h - stripe;
    if (tag) {
      doc.setFont("helvetica", "bold").setFontSize(Math.max(5, size.f1 - 3)).setTextColor(110);
      doc.text(tag, x + 0.8, top + 0.8, { baseline: "top" });
      doc.setTextColor(0);
    }
    if (blank) {
      doc.setFont("helvetica", "bold").setFontSize(Math.max(5, size.f1 - 2)).setTextColor(120);
      doc.text(String(n), x + size.w - 0.8, top + 0.8, { baseline: "top", align: "right" });
      doc.setTextColor(0);
      return;
    }
    doc.setFont("helvetica", "bold").setFontSize(size.f1);
    const l1 = doc.splitTextToSize(fix(`${n} ${s.n.toUpperCase()}`).trim(), size.w - 1.6) as string[];
    doc.setFont("helvetica", "normal").setFontSize(size.f2);
    const l2 = s.t ? (doc.splitTextToSize(fix(s.t), size.w - 1.6) as string[]) : [];
    const lh1 = size.f1 * PT * 1.12;
    const lh2 = size.f2 * PT * 1.12;
    const total = l1.length * lh1 + (l2.length ? 0.5 + l2.length * lh2 : 0);
    let ty = top + Math.max(0, (avail - total) / 2);
    doc.setFont("helvetica", "bold").setFontSize(size.f1);
    doc.text(l1, x + size.w / 2, ty, { align: "center", baseline: "top", lineHeightFactor: 1.12 });
    ty += l1.length * lh1 + 0.5;
    if (l2.length) {
      doc.setFont("helvetica", "normal").setFontSize(size.f2);
      doc.text(l2, x + size.w / 2, ty, { align: "center", baseline: "top", lineHeightFactor: 1.12 });
    }
  };

  const cell = (x: number, y: number, n: number, f: Fader) => {
    if (f.same) {
      half(x, y, size.h, f.a, n, "");
      return;
    }
    half(x, y, size.h / 2, f.a, n, "A");
    half(x, y + size.h / 2, size.h / 2, sideB(f), n, "B");
    doc.setLineDashPattern([], 0).setLineWidth(0.25).line(x, y + size.h / 2, x + size.w, y + size.h / 2);
  };

  /** A run of neighbouring cells with an outer frame and dashed cuts. */
  const run = (x: number, y: number, list: { n: number; f: Fader }[]) => {
    list.forEach((it, i) => cell(x + i * size.w, y, it.n, it.f));
    doc.setDrawColor(0).setLineWidth(0.3).setLineDashPattern([], 0).rect(x, y, size.w * list.length, size.h);
    doc.setLineDashPattern([1.2, 1], 0).setLineWidth(0.25);
    for (let i = 1; i < list.length; i++) doc.line(x + i * size.w, y, x + i * size.w, y + size.h);
    doc.setLineDashPattern([], 0);
  };

  const faderFor = (n: number): Fader =>
    blank
      ? { same: mode === "blank", a: { n: "", t: "", cor: "", in: "", con: "" }, b: { n: "", t: "", cor: "", in: "", con: "" } }
      : data.faders[n - 1];

  let y = 26;
  for (const piece of tapePieces(data.cfg)) {
    if (y + size.h + 6 > 200) {
      doc.addPage();
      y = 14;
    }
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(100);
    doc.text(`Faders ${piece.from}-${piece.to}${piece.from > 1 && piece.from !== 17 ? " (emenda com o pedaço anterior)" : ""}`, PAGE_MARGIN_MM, y);
    doc.setTextColor(0);
    const groups: [number, number][] =
      piece.gapAfter !== null && piece.from <= piece.gapAfter && piece.to > piece.gapAfter
        ? [[piece.from, piece.gapAfter], [piece.gapAfter + 1, piece.to]]
        : [[piece.from, piece.to]];
    for (const [a, b] of groups) {
      const list = Array.from({ length: b - a + 1 }, (_, i) => ({ n: a + i, f: faderFor(a + i) }));
      run(PAGE_MARGIN_MM + cellX(piece, a, data.cfg), y + 2, list);
    }
    y += size.h + 9;
  }
}

function labelPdf(data: SoundData, mode: LabelMode) {
  const doc = newDoc("landscape");
  const c = data.cfg;
  const blank = mode !== "full";
  title(
    doc,
    blank ? "Etiqueta da mesa - modelo em branco" : `Etiqueta da mesa - faders 1 a ${FADERS}`,
    `${c.w} mm por fader · ${c.h} mm de altura · correção ${c.k}%` +
      (blank
        ? mode === "blankAB"
          ? " · dividida A (em cima) / B (embaixo)"
          : " · célula inteira"
        : " · célula inteira = igual em A e B; dividida = A em cima, B embaixo") +
      " · imprima em Tamanho real / 100%",
  );
  drawLabels(doc, data, mode);
  return doc;
}

function calibrationPdf(data: SoundData) {
  const doc = newDoc("landscape");
  const c = data.cfg;
  const size = cellSize(c);
  title(doc, "Teste de calibração - etiqueta da mesa", `Largura ${c.w} mm · altura ${c.h} mm · correção ${c.k}%. Imprima em Tamanho real / 100%.`);
  doc.setFont("helvetica", "normal").setFontSize(9);
  doc.text("1) A régua de 0 a 100 deve medir exatamente 100 mm. Se medir 98, use correção 102 (100 ÷ 98 × 100).", 10, 28);
  const ry = 40;
  doc.setLineWidth(0.3).line(10, ry, 10 + 100 * size.k, ry);
  for (let i = 0; i <= 100; i += 10) {
    const xx = 10 + i * size.k;
    doc.line(xx, ry, xx, ry - (i % 50 ? 3 : 5));
    doc.setFontSize(7).text(String(i), xx, ry - 6, { align: "center" });
  }
  doc.setFontSize(9).text("2) Encoste na mesa: cada tracejado deve cair entre dois faders e a altura deve entrar no porta-etiqueta.", 10, ry + 10);
  // Four whole cells with the current size and fonts, like the real strip
  const y = ry + 15;
  for (let i = 0; i < 4; i++) {
    const x = 10 + i * size.w;
    doc.setFont("helvetica", "bold").setFontSize(size.f1);
    doc.text(`${i + 1} CANAL`, x + size.w / 2, y + size.h / 2 - 2, { align: "center", baseline: "top" });
    doc.setFont("helvetica", "normal").setFontSize(size.f2);
    doc.text("detalhe", x + size.w / 2, y + size.h / 2 + 2, { align: "center", baseline: "top" });
  }
  doc.setDrawColor(0).setLineWidth(0.3).setLineDashPattern([], 0).rect(10, y, size.w * 4, size.h);
  doc.setLineDashPattern([1.2, 1], 0).setLineWidth(0.25);
  for (let i = 1; i < 4; i++) doc.line(10 + i * size.w, y, 10 + i * size.w, y + size.h);
  doc.setLineDashPattern([], 0);
  return doc;
}

// ── 2. Snakes ───────────────────────────────────────────────────────────────

/** An XLR connector seen from the front: ring and three pins. */
function xlr(doc: jsPDF, cx: number, cy: number, r: number) {
  doc.setDrawColor(0).setLineWidth(0.3).setLineDashPattern([], 0).circle(cx, cy, r, "S");
  doc.setFillColor(0, 0, 0);
  for (const [dx, dy] of [[-0.42, -0.1], [0.42, -0.1], [0, 0.45]]) doc.circle(cx + dx * r, cy + dy * r, r * 0.13, "F");
}

const SNAKE_PAD = 3;

/** One snake box, `w` mm wide, cable at the bottom. Returns the y below it. */
function drawSnake(doc: jsPDF, data: SoundData, id: MedusaId, x0: number, y0: number, w: number, ch: number): number {
  const rows = snakeRows(data, id);
  const gap = 1.2;
  const cw = (w - 2 * SNAKE_PAD - 5 * gap) / 6;
  const boxH = 2 * SNAKE_PAD + rows.length * ch + Math.max(0, rows.length - 1) * gap;
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0).text(fix(data.medusas[id].nome), x0, y0 + 3.5);
  const top = y0 + 9;
  doc.setDrawColor(0).setLineDashPattern([], 0).setLineWidth(0.9);
  doc.roundedRect(x0 + w / 2 - 14, top - 3.5, 28, 7, 2, 2, "S"); // handle
  doc.setFillColor(...rgb(snakeHex(data, id) ?? "#ffffff")).roundedRect(x0, top, w, boxH, 2, 2, "FD");
  doc.setFillColor(90, 90, 90).setLineWidth(0.3).rect(x0 + w / 2 - 4, top + boxH, 8, 3, "FD"); // cable
  rows.forEach((row, r) =>
    row.forEach((c, i) => {
      const x = x0 + SNAKE_PAD + i * (cw + gap);
      const y = top + SNAKE_PAD + r * (ch + gap);
      doc.setDrawColor(130).setLineWidth(0.2);
      if (c.kind === "out") doc.setFillColor(255, 236, 220);
      else if (c.kind === "off") doc.setFillColor(225, 225, 225);
      else doc.setFillColor(255, 255, 255);
      doc.roundedRect(x, y, cw, ch, 1, 1, "FD");
      doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(0);
      const color = connectorColor(data, c.connector);
      if (color) doc.setFillColor(...rgb(color)).rect(x + 0.5, y + 0.6, doc.getTextWidth(c.connector) + 1, 4, "F");
      doc.text(c.connector, x + 1, y + 1.2, { baseline: "top" });
      xlr(doc, x + cw - 3.4, y + 3.2, 2.3);
      if (c.kind === "off") {
        doc.setFont("helvetica", "normal").setFontSize(6).setTextColor(90).text("INATIVO", x + 1, y + ch - 1.2).setTextColor(0);
        return;
      }
      if (c.name) {
        doc.setFont("helvetica", "bold").setFontSize(7);
        doc.text((doc.splitTextToSize(fix(c.name), cw - 2) as string[]).slice(0, 2), x + 1, y + 6.4, { baseline: "top" });
      }
      if (c.to) doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(60).text(fix(c.to), x + 1, y + ch - 1.2).setTextColor(0);
    }),
  );
  return top + boxH + 3;
}

function snakesPdf(data: SoundData, blank: boolean) {
  const doc = newDoc("landscape");
  title(doc, blank ? "Medusas - modelo em branco" : "Medusas", "Vista de frente, cabo embaixo · branco = entrada (vai para a mesa) · laranja = saída AUX (vem da mesa) · cinza = inativo");
  const source = blank ? withoutPatch(data) : data;
  // The page fits five rows at the best height; bigger snakes get lower cells.
  const rows = Math.max(1, ...MEDUSAS.map((id) => snakeRows(source, id).length));
  const ch = Math.min(24, (200 - 26 - 12 - 2 * SNAKE_PAD) / rows - 1.2);
  MEDUSAS.forEach((id, i) => drawSnake(doc, source, id, 10 + i * 141, 26, 136, ch));
  return doc;
}

// ── 3. Back of the desk ─────────────────────────────────────────────────────

/** Desk inputs and the snake connector plugged in each; no channel names. */
function drawRear(doc: jsPDF, data: SoundData, x0: number, y0: number, w: number, rowH: number): number {
  const rows = rearRows(data);
  const pad = 3;
  const cw = (w - 2 * pad) / 16;
  const h = rows.length * rowH + 2 * pad;
  doc.setDrawColor(0).setLineDashPattern([], 0).setLineWidth(0.9).roundedRect(x0, y0, w, h, 2, 2, "S");
  const r = Math.min(cw * 0.33, rowH * 0.2);
  rows.forEach((row, ri) =>
    row.forEach((c, i) => {
      const x = x0 + pad + i * cw;
      const y = y0 + pad + ri * rowH;
      const fs = Math.min(11, cw * 0.62);
      doc.setFont("helvetica", "normal").setFontSize(fs * 0.85).setTextColor(60);
      doc.text(`IN ${c.input}`, x + cw / 2, y + 1, { align: "center", baseline: "top" }).setTextColor(0);
      xlr(doc, x + cw / 2, y + rowH * 0.2 + r, r);
      const by = y + rowH * 0.24 + 2 * r;
      const bh = Math.min(10, y + rowH - 1 - by);
      doc.setFillColor(...rgb(connectorColor(data, c.connector) ?? "#ffffff")).setDrawColor(130).setLineWidth(0.2).rect(x + 0.5, by, cw - 1, bh, "FD");
      if (c.connector) doc.setFont("helvetica", "bold").setFontSize(fs).text(c.connector, x + cw / 2, by + bh / 2, { align: "center", baseline: "middle", maxWidth: cw - 1 });
    }),
  );
  return y0 + h;
}

function rearPdf(data: SoundData, blank: boolean) {
  const doc = newDoc("landscape");
  title(doc, blank ? "Traseira da mesa - modelo em branco" : "Traseira da mesa", ["Si Expression 3 vista por trás · em cima, a entrada da mesa; no quadro, o conector da medusa", snakeLegend(data)].filter(Boolean).join(" · "));
  drawRear(doc, blank ? withoutPatch(data) : data, 10, 30, 277, 50);
  return doc;
}

// ── 4. Summary: one sheet, front and back ───────────────────────────────────

/** Write one line at `fs` pt, smaller if needed to fit `w`; cut with "..." as a last resort. */
function fitText(doc: jsPDF, t: string, x: number, y: number, w: number, fs: number, minFs: number) {
  let text = fix(t);
  let size = fs;
  doc.setFontSize(size);
  while (size > minFs && doc.getTextWidth(text) > w) doc.setFontSize((size -= 0.5));
  if (doc.getTextWidth(text) > w) {
    while (text && doc.getTextWidth(`${text}...`) > w) text = text.slice(0, -1);
    text = `${text.trimEnd()}...`;
  }
  doc.text(text, x, y, { baseline: "top" });
}

/** Channels for the summary: colour bar, name over detail, input over snake connector. */
function channelTable(doc: jsPDF, data: SoundData, x0: number, y0: number) {
  const W = { fader: 10, name: 37, patch: 14 };
  const rowH = 8;
  const headH = 5;
  const total = W.fader + 2 * (W.name + W.patch);
  doc.setDrawColor(120).setLineWidth(0.2).setLineDashPattern([], 0);
  let hx = x0;
  for (const [t, w] of [["Fader", W.fader], ["Página A", W.name], ["Patch", W.patch], ["Página B", W.name], ["Patch", W.patch]] as const) {
    doc.setFillColor(235, 235, 235).rect(hx, y0, w, headH, "FD");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(0).text(t, hx + 1, y0 + 1.2, { baseline: "top" });
    hx += w;
  }
  const side = (x: number, y: number, s: Side) => {
    if (s.cor) doc.setFillColor(...rgb(MIC_COLORS[s.cor])).setDrawColor(120).rect(x + 0.6, y + 0.6, 2.2, rowH - 1.2, "FD");
    doc.setTextColor(0);
    if (s.n) fitText(doc.setFont("helvetica", "bold"), s.n, x + 3.8, y + (s.t ? 1 : 2.5), W.name - 4.6, 8.5, 6);
    if (s.t) fitText(doc.setFont("helvetica", "normal").setTextColor(70), s.t, x + 3.8, y + 4.8, W.name - 4.6, 6.5, 5);
    const px = x + W.name + 1;
    const color = connectorColor(data, s.con);
    if (color) doc.setFillColor(...rgb(color)).rect(x + W.name, y + (s.in ? 4.1 : 0), W.patch, s.in ? rowH - 4.1 : rowH, "F");
    if (s.in) fitText(doc.setFont("helvetica", "bold").setTextColor(0), inputLabel(s.in), px, y + (s.con ? 1 : 2.5), W.patch - 2, 8, 5);
    if (s.con) fitText(doc.setFont("helvetica", "normal").setTextColor(70), s.con, px, y + (s.in ? 4.6 : 2.5), W.patch - 2, 7, 5);
    doc.setTextColor(0);
  };
  data.faders.forEach((f, i) => {
    const y = y0 + headH + i * rowH;
    const a = x0 + W.fader;
    const b = a + W.name + W.patch;
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0).text(String(i + 1), x0 + W.fader / 2, y + rowH / 2, { align: "center", baseline: "middle" });
    side(a, y, f.a);
    if (!f.same) side(b, y, f.b);
    else if (f.a.n) doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(110).text("= A", b + 3.8, y + 2.6, { baseline: "top" }).setTextColor(0);
    doc.setDrawColor(120).setLineWidth(0.2).line(x0, y + rowH, x0 + total, y + rowH);
  });
  const bottom = y0 + headH + data.faders.length * rowH;
  for (const x of [x0, x0 + W.fader, x0 + W.fader + W.name + W.patch, x0 + total]) doc.line(x, y0, x, bottom);
  return x0 + total;
}

/** The colour of a list of connectors, when they are all from the same snake. */
function sharedColor(data: SoundData, connectors: string[]): string | null {
  const colors = new Set(connectors.map((c) => connectorColor(data, c)));
  return colors.size === 1 ? [...colors][0] : null;
}

function summaryPdf(data: SoundData) {
  const doc = newDoc("portrait");
  title(doc, "Som · resumo", ["Frente: canais, mixes e efeitos · Verso: medusas e traseira da mesa", snakeLegend(data)].filter(Boolean).join(" · "));
  const x = channelTable(doc, data, 10, 23) + 4;
  const w = 200 - x;
  const o = { fs: 7.5, bold0: true };
  let y = table(doc, x, 23, [{ t: "Mix", w: 9 }, { t: "Nome", w: w - 27 }, { t: "Sai por", w: 18 }], data.mixes.map((m, i) => [String(i + 1), m.nome, outputsOfMix(data, i + 1).join(", ")]), { ...o, maxLines: 2, fill: (v, col) => (col === 2 ? sharedColor(data, v.split(", ")) : null) });
  y = table(
    doc,
    x,
    y + 4,
    [{ t: "FX", w: 9 }, { t: "Tipo / zona", w: (w - 9) * 0.45 }, { t: "Quem envia", w: (w - 9) * 0.55 }],
    data.fx.map((f, i) => [`FX${i + 1}`, `${f.tipo}${f.zona ? ` (${f.zona})` : ""}`, f.quem]),
    { ...o, maxLines: 4 },
  );
  table(doc, x, y + 4, [{ t: "Matrix", w: 13 }, { t: "Uso", w: w - 13 }], data.mtx.map((m, i) => [`MTX${i + 1}`, m.uso]), { ...o, maxLines: 3 });

  doc.addPage();
  title(doc, "Som · medusas e traseira da mesa");
  const rows = MEDUSAS.reduce((n, id) => n + Math.max(1, snakeRows(data, id).length), 0);
  const ch = Math.min(17, (283 - 18 - 62 - 2 * 20) / rows - 1.2);
  let py = 18;
  for (const id of MEDUSAS) py = drawSnake(doc, data, id, 10, py, 190, ch) + 2;
  doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0).text("Traseira da mesa", 10, py + 3.5);
  drawRear(doc, data, 10, py + 6, 190, 23);
  return doc;
}

// ── Entry point ─────────────────────────────────────────────────────────────

const FILENAMES: Record<PdfKind, string> = {
  etiqueta: "etiqueta-mesa.pdf",
  calibracao: "etiqueta-mesa-calibracao.pdf",
  "modelo-etiqueta": "etiqueta-mesa-modelo-inteira.pdf",
  "modelo-etiqueta-ab": "etiqueta-mesa-modelo-AB.pdf",
  medusas: "medusas.pdf",
  "modelo-medusas": "medusas-modelo.pdf",
  traseira: "traseira-mesa.pdf",
  "modelo-traseira": "traseira-mesa-modelo.pdf",
  resumo: "som-resumo.pdf",
};

/**
 * Render one PDF. `versionDate` ("dd/mm/aaaa") puts "Versão de …" in the
 * footer of every page; used when the PDF comes from an older version.
 */
export function renderSoundPdf(kind: PdfKind, data: SoundData, versionDate?: string): { filename: string; bytes: ArrayBuffer } {
  const doc =
    kind === "etiqueta" ? labelPdf(data, "full")
    : kind === "calibracao" ? calibrationPdf(data)
    : kind === "modelo-etiqueta" ? labelPdf(data, "blank")
    : kind === "modelo-etiqueta-ab" ? labelPdf(data, "blankAB")
    : kind === "medusas" ? snakesPdf(data, false)
    : kind === "modelo-medusas" ? snakesPdf(data, true)
    : kind === "traseira" ? rearPdf(data, false)
    : kind === "modelo-traseira" ? rearPdf(data, true)
    : summaryPdf(data);
  if (versionDate) {
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      const h = doc.internal.pageSize.getHeight();
      doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(100).text(`Versão de ${versionDate}`, 10, h - 5).setTextColor(0);
    }
  }
  return { filename: FILENAMES[kind], bytes: doc.output("arraybuffer") };
}
