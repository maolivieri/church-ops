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
  defaultSound,
  deskInputs,
  outputsOfMix,
  sideB,
  snakeCells,
  tapePieces,
  type Fader,
  type Side,
  type SoundData,
} from "@/domain/sound";

export const PDF_KINDS = [
  "etiqueta",
  "calibracao",
  "geral",
  "patches",
  "modelo-etiqueta",
  "modelo-etiqueta-ab",
  "modelo-geral",
  "modelo-patches",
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

/** A simple table with wrapped text; `minH` leaves room to write by hand. */
function table(
  doc: jsPDF,
  x: number,
  y0: number,
  cols: Col[],
  rows: string[][],
  o: { fs?: number; minH?: number; pageH?: number; bold0?: boolean } = {},
): number {
  const fs = o.fs ?? 8;
  const lh = fs * PT * 1.2;
  const pageH = o.pageH ?? 287;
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
    const cells = r.map((v, i) => doc.splitTextToSize(fix(v), cols[i].w - 2) as string[]);
    const h = Math.max(o.minH ?? 0, Math.max(...cells.map((c) => c.length)) * lh + 2);
    if (y + h > pageH) {
      doc.addPage();
      y = 12;
      head();
      doc.setFont("helvetica", "normal");
    }
    let cx = x;
    cells.forEach((c, i) => {
      doc.rect(cx, y, cols[i].w, h);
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

// ── 2. General sheet ────────────────────────────────────────────────────────

function generalPdf(data: SoundData, blank: boolean) {
  const doc = newDoc("portrait");
  const bl = (v: string) => (blank ? "" : v);
  title(doc, blank ? "Folha geral - modelo em branco" : "Som · folha geral", blank ? "Preencha à mão" : undefined);
  const rows = data.faders.map((f, i) => {
    const b = sideB(f);
    return [String(i + 1), bl(f.a.n), bl(f.a.t), blank ? "" : f.same ? (f.a.n ? "= A" : "") : b.n, blank || f.same ? "" : b.t];
  });
  const y = table(
    doc,
    10,
    23,
    [{ t: "Fader", w: 12 }, { t: "Página A · nome", w: 52 }, { t: "A · detalhe", w: 36 }, { t: "Página B · nome", w: 52 }, { t: "B · detalhe", w: 38 }],
    rows,
    { fs: 7.5, bold0: true, minH: blank ? 5.2 : 0 },
  );
  const yy = y + 5;
  table(
    doc,
    10,
    yy,
    [{ t: "Mix", w: 10 }, { t: "Nome", w: 58 }, { t: "Sai por", w: 22 }],
    data.mixes.map((m, i) => [String(i + 1), bl(m.nome), blank ? "" : outputsOfMix(data, i + 1).join(", ")]),
    { fs: 7.5, bold0: true, minH: blank ? 5 : 0 },
  );
  const y2 = table(
    doc,
    105,
    yy,
    [{ t: "FX", w: 11 }, { t: "Tipo / zona", w: 36 }, { t: "Quem envia", w: 48 }],
    data.fx.map((f, i) => [`FX${i + 1}`, blank ? "" : `${f.tipo}${f.zona ? ` (${f.zona})` : ""}`, bl(f.quem)]),
    { fs: 7.5, bold0: true, minH: blank ? 7 : 0 },
  );
  table(
    doc,
    105,
    y2 + 4,
    [{ t: "Matrix", w: 14 }, { t: "Uso", w: 81 }],
    data.mtx.map((m, i) => [`MTX${i + 1}`, bl(m.uso)]),
    { fs: 7.5, bold0: true, minH: blank ? 5 : 0 },
  );
  return doc;
}

// ── 3. Patches ──────────────────────────────────────────────────────────────

function patchesPdf(data: SoundData, blank: boolean) {
  const doc = newDoc("landscape");
  title(doc, blank ? "Patches - modelo em branco" : "Patches · traseira da mesa (entrada ← conector da medusa)", blank ? "Preencha à mão" : undefined);
  const inputs = deskInputs(data);
  const row = (i: number) => {
    const x = inputs[i - 1];
    return [`IN ${i}`, blank ? "" : x.connector, blank ? "" : x.names.join(" / ")];
  };
  const cols = [{ t: "Entrada", w: 16 }, { t: "Conector", w: 22 }, { t: "Canal", w: 96 }];
  const opts = { fs: 8, bold0: true, minH: 9, pageH: 200 };
  table(doc, 10, 24, cols, Array.from({ length: 16 }, (_, i) => row(i + 1)), opts);
  table(doc, 153, 24, cols, Array.from({ length: 16 }, (_, i) => row(i + 17)), opts);

  doc.addPage();
  title(doc, blank ? "Medusas - modelo em branco" : "Medusas · entradas e saídas", "Fileiras de 6, como na medusa · ENTRADA vai para a mesa · SAÍDA vem da mesa");
  const cw = 22.4;
  const ch = 17;
  const gap = 1.2;
  const source = blank ? defaultSound() : data;
  MEDUSAS.forEach((id, mi) => {
    const x0 = 10 + mi * 141;
    doc.setFont("helvetica", "bold").setFontSize(10).text(fix(source.medusas[id].nome), x0, 28);
    snakeCells(source, id).forEach((c, i) => {
      const x = x0 + (i % 6) * (cw + gap);
      const y = 31 + Math.floor(i / 6) * (ch + gap);
      doc.setDrawColor(0).setLineWidth(0.25);
      if (c.kind === "out") doc.setFillColor(255, 236, 220).rect(x, y, cw, ch, "FD");
      else if (c.kind === "off") doc.setFillColor(225, 225, 225).rect(x, y, cw, ch, "FD");
      else doc.rect(x, y, cw, ch);
      doc.setFont("helvetica", "bold").setFontSize(8.5).text(c.connector, x + 1, y + 1, { baseline: "top" });
      doc.setFont("helvetica", "normal").setFontSize(5.5).setTextColor(100);
      doc.text(c.kind === "out" ? "SAÍDA" : c.kind === "off" ? "INATIVO" : "ENTRADA", x + cw - 1, y + 1.2, { baseline: "top", align: "right" });
      doc.setTextColor(0);
      if (c.kind === "off" && !blank) {
        doc.setDrawColor(120).line(x + 1, y + ch - 1, x + cw - 1, y + 5.5);
      }
      if (!blank && c.kind !== "off") {
        doc.setFontSize(7).setFont("helvetica", "bold");
        doc.text((doc.splitTextToSize(fix(c.name), cw - 2) as string[]).slice(0, 2), x + 1, y + 5.5, { baseline: "top" });
        doc.setFont("helvetica", "normal").setFontSize(6).setTextColor(80).text(fix(c.to), x + 1, y + ch - 1.2).setTextColor(0);
      }
    });
  });
  return doc;
}

// ── Entry point ─────────────────────────────────────────────────────────────

const FILENAMES: Record<PdfKind, string> = {
  etiqueta: "etiqueta-mesa.pdf",
  calibracao: "etiqueta-mesa-calibracao.pdf",
  geral: "folha-geral.pdf",
  patches: "patches.pdf",
  "modelo-etiqueta": "etiqueta-mesa-modelo-inteira.pdf",
  "modelo-etiqueta-ab": "etiqueta-mesa-modelo-AB.pdf",
  "modelo-geral": "folha-geral-modelo.pdf",
  "modelo-patches": "patches-modelo.pdf",
};

/**
 * Render one PDF. `versionDate` ("dd/mm/aaaa") puts "Versão de …" in the
 * footer of every page; used when the PDF comes from an older version.
 */
export function renderSoundPdf(kind: PdfKind, data: SoundData, versionDate?: string): { filename: string; bytes: ArrayBuffer } {
  const doc =
    kind === "etiqueta" ? labelPdf(data, "full")
    : kind === "calibracao" ? calibrationPdf(data)
    : kind === "geral" ? generalPdf(data, false)
    : kind === "patches" ? patchesPdf(data, false)
    : kind === "modelo-etiqueta" ? labelPdf(data, "blank")
    : kind === "modelo-etiqueta-ab" ? labelPdf(data, "blankAB")
    : kind === "modelo-geral" ? generalPdf(data, true)
    : patchesPdf(data, true);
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
