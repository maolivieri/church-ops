import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db/client";
import * as repo from "@/data/repo";
import {
  FADERS,
  cellSize,
  cellX,
  configFromFields,
  connectorColor,
  defaultSound,
  formatVersionDate,
  inputLabel,
  offInputs,
  outputsOfMix,
  rearRows,
  snakeCells,
  snakeLegend,
  snakeRows,
  soundFromFields,
  soundSchema,
  soundWarnings,
  tapePieces,
  withoutPatch,
  type SoundData,
} from "@/domain/sound";
import { isPdfKind, PDF_KINDS, renderSoundPdf } from "@/app/som/pdf";

/** A sound setup with a few fictitious channels. */
function sample(): SoundData {
  const d = defaultSound();
  d.faders[0] = { same: true, a: { n: "Voz 1", t: "Pessoa A", cor: "rosa", in: "1", con: "01E" }, b: d.faders[0].b };
  d.faders[4] = {
    same: false,
    a: { n: "Violão", t: "", cor: "", in: "5", con: "05E" },
    b: { n: "Solo violão", t: "", cor: "", in: "5", con: "05E" },
  };
  return d;
}

const pdfText = (bytes: ArrayBuffer) => Buffer.from(bytes).toString("latin1");

describe("label geometry", () => {
  it("makes a 26 × 32 mm cell exactly that size without correction", () => {
    const s = cellSize(defaultSound().cfg);
    expect([s.w, s.h]).toEqual([26, 32]);
    expect(s.stripe).toBeCloseTo(1.8);
  });

  it("applies the printer correction to every length", () => {
    const s = cellSize({ ...defaultSound().cfg, k: 102 });
    expect(s.w).toBeCloseTo(26.52);
    expect(s.h).toBeCloseTo(32.64);
    expect(s.stripe).toBeCloseTo(1.836);
    expect(s.gap).toBeCloseTo(20.4);
  });

  it("splits the tape at the gap between faders 16 and 17, then to fit A4 landscape", () => {
    const pieces = tapePieces(defaultSound().cfg);
    // 277 mm usable / 26 mm = 10 cells per piece
    expect(pieces).toEqual([
      { from: 1, to: 10, gapAfter: null },
      { from: 11, to: 16, gapAfter: null },
      { from: 17, to: 26, gapAfter: null },
      { from: 27, to: 30, gapAfter: null },
    ]);
    for (const p of pieces) expect((p.to - p.from + 1) * 26).toBeLessThanOrEqual(277);
  });

  it("keeps the whole tape, gap included, in one piece when it fits", () => {
    const pieces = tapePieces({ ...defaultSound().cfg, w: 8 }, 297, 10);
    expect(pieces).toEqual([{ from: 1, to: FADERS, gapAfter: 16 }]);
    const cfg = { ...defaultSound().cfg, w: 8 };
    // fader 17 sits after 16 cells and the gap
    expect(cellX(pieces[0], 17, cfg)).toBeCloseTo(16 * 8 + 20);
    expect(cellX(pieces[0], 16, cfg)).toBeCloseTo(15 * 8);
  });

  it("never makes a piece wider than the page, whatever the correction", () => {
    for (const k of [90, 100, 105, 110]) {
      const cfg = { ...defaultSound().cfg, k };
      for (const p of tapePieces(cfg)) expect((p.to - p.from + 1) * cellSize(cfg).w).toBeLessThanOrEqual(277 + 1e-9);
    }
  });
});

describe("patch warnings (R18)", () => {
  it("is quiet for a consistent patch, including a channel mirrored on page B", () => {
    expect(soundWarnings(sample())).toEqual([]);
  });

  it("warns when the same connector feeds different channels", () => {
    const d = sample();
    d.faders[1] = { same: true, a: { n: "Voz 2", t: "", cor: "", in: "2", con: "01E" }, b: d.faders[1].b };
    expect(soundWarnings(d)).toEqual([expect.stringContaining("conector 01E está em canais diferentes")]);
  });

  it("warns when a desk input has two connectors", () => {
    const d = sample();
    d.faders[5] = { same: true, a: { n: "Outro", t: "", cor: "", in: "1", con: "02E" }, b: d.faders[5].b };
    expect(soundWarnings(d)).toEqual([expect.stringContaining("entrada 1 da mesa tem mais de um conector")]);
  });

  it("warns when an inactive connector is in use", () => {
    const d = sample();
    d.medusas.E.off = "1, 10";
    expect(soundWarnings(d)).toEqual([expect.stringContaining("01E")]);
    expect(soundWarnings(d)[0]).toContain("inativo");
  });

  it("warns about a connector the snake does not have", () => {
    const d = sample();
    d.faders[2] = { same: true, a: { n: "Fora", t: "", cor: "", in: "3", con: "25E" }, b: d.faders[2].b };
    d.faders[3] = { same: true, a: { n: "Lixo", t: "", cor: "", in: "4", con: "XYZ" }, b: d.faders[3].b };
    d.saidas = [{ con: "AUX9D", nome: "In-ear", origem: "Mix 2" }];
    const w = soundWarnings(d);
    expect(w).toHaveLength(3);
    expect(w.join(" ")).toContain("25E");
    expect(w.join(" ")).toContain("XYZ");
    expect(w.join(" ")).toContain("AUX9D");
  });

  it("does not block anything: it only returns text", () => {
    expect(soundSchema.safeParse(defaultSound()).success).toBe(true);
  });
});

describe("snake and sheet helpers", () => {
  it("lists inputs then AUX outputs, marking inactive ones", () => {
    const d = sample();
    d.medusas.D = { nome: "Direita", in: 3, out: 2, off: "02", cor: "" };
    d.saidas = [{ con: "AUX1D", nome: "In-ear Baixo", origem: "Mix 3" }];
    const cells = snakeCells(d, "D");
    expect(cells.map((c) => [c.connector, c.kind])).toEqual([
      ["01D", "in"],
      ["02D", "off"],
      ["03D", "in"],
      ["AUX1D", "out"],
      ["AUX2D", "out"],
    ]);
    expect(cells[3]).toMatchObject({ name: "In-ear Baixo", to: "Mix 3" });
    expect(snakeCells(d, "E")[0]).toMatchObject({ connector: "01E", name: "Voz 1", to: "IN 1" });
  });

  it("shows each mix with the outputs it comes out of", () => {
    const d = defaultSound();
    d.saidas = [{ con: "AUX1D", nome: "In-ear", origem: "mix 2" }];
    expect(outputsOfMix(d, 2)).toEqual(["AUX1D"]);
    expect(outputsOfMix(d, 3)).toEqual([]);
  });

  it("pads inactive inputs", () => {
    expect(offInputs("1, 02 ,10")).toEqual(["01", "02", "10"]);
  });

  it("writes the version date in São Paulo time", () => {
    expect(formatVersionDate(new Date("2026-12-21T02:00:00Z"))).toBe("20/12/2026");
  });
});

describe("editor form", () => {
  const fields = (extra: Record<string, string> = {}) => {
    const f: Record<string, string> = {
      "med.E.nome": "Esquerda",
      "med.E.in": "20",
      "med.E.out": "4",
      "med.D.nome": "Direita",
      "med.D.in": "20",
      "med.D.out": "8",
      ...extra,
    };
    return (n: string) => f[n] ?? "";
  };

  it("builds a snapshot; A = B copies side A; empty output rows are dropped", () => {
    const r = soundFromFields(
      fields({ "f0.a.n": "Voz 1", "f0.a.con": "01e", "f0.same": "on", "f0.b.n": "ignorado", "out0.con": "aux1d", "out0.nome": "In-ear" }),
      { ...defaultSound().cfg, w: 27 },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.cfg.w).toBe(27); // the sizes are edited on the print view
    expect(r.data.faders[0].b.n).toBe("Voz 1");
    expect(r.data.faders[0].a.con).toBe("01E");
    expect(r.data.saidas).toEqual([{ con: "AUX1D", nome: "In-ear", origem: "" }]);
  });

  it("refuses sizes outside the limits with a readable message", () => {
    const sent: Record<string, string> = { "cfg.w": "3" };
    const r = configFromFields((n) => sent[n] ?? null, defaultSound().cfg);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.errors[0]).toContain("Distância entre faders");
  });
});

describe("print settings", () => {
  const read = (sent: Record<string, string>) => configFromFields((n) => sent[n] ?? null, defaultSound().cfg);

  it("changes only the sizes that were typed, accepting a decimal comma", () => {
    expect(read({ "cfg.w": "26,5", "cfg.h": "30" })).toEqual({ ok: true, cfg: { ...defaultSound().cfg, w: 26.5, h: 30 } });
  });

  it("refuses an empty size and an unknown position", () => {
    expect(read({ "cfg.h": "" })).toMatchObject({ ok: false, errors: [expect.stringContaining("Altura")] });
    expect(read({ "cfg.in1": "meio" })).toMatchObject({ ok: false, errors: [expect.stringContaining("entrada 1")] });
  });

  it("opens versions saved before the back-panel drawing existed", () => {
    const old = JSON.parse(JSON.stringify(sample()));
    delete old.cfg.in1;
    expect(soundSchema.parse(old).cfg.in1).toBe("cima-esquerda");
  });
});

describe("drawings of the snakes and the back of the desk", () => {
  it("draws a snake in rows of six, the AUX outputs right after input 20", () => {
    const rows = snakeRows(defaultSound(), "E");
    expect(rows.map((r) => r.length)).toEqual([6, 6, 6, 6]);
    expect(rows[3].map((c) => c.connector)).toEqual(["19E", "20E", "AUX1E", "AUX2E", "AUX3E", "AUX4E"]);
  });

  it("shows desk input and snake connector on the back, never the channel name", () => {
    const rows = rearRows(sample());
    expect(rows.map((r) => r.length)).toEqual([16, 16]);
    expect(rows[0][0]).toEqual({ input: "1", connector: "01E" });
    expect(JSON.stringify(rows)).not.toContain("Voz 1");
    expect(pdfText(renderSoundPdf("traseira", sample()).bytes)).toContain("(05E)");
    expect(pdfText(renderSoundPdf("traseira", sample()).bytes)).not.toContain("Viol");
  });

  it("tells the snakes apart by the light background chosen for each", () => {
    const d = sample();
    expect(["01E", "AUX4E", "", "01D", "AUX1D"].map((c) => connectorColor(d, c))).toEqual([null, null, null, "#ffdce8", "#ffdce8"]);
    expect(snakeLegend(d)).toBe("Rosa = Medusa direita");
    const pink = /\b1\.? 0\.86 0\.91 rg/;
    const green = "0.83 0.98 0.85 rg";
    expect(pdfText(renderSoundPdf("traseira", d).bytes)).not.toMatch(pink); // only the left snake is in use
    d.faders[0].a.con = "01D";
    expect(pdfText(renderSoundPdf("traseira", d).bytes)).toMatch(pink);

    d.medusas.D.cor = "";
    d.medusas.E.cor = "verde";
    expect([connectorColor(d, "01D"), connectorColor(d, "05E")]).toEqual([null, "#d3f9d8"]);
    expect(snakeLegend(d)).toBe("Verde = Medusa esquerda");
    for (const kind of ["traseira", "medusas", "resumo"] as const) {
      const text = pdfText(renderSoundPdf(kind, d).bytes);
      expect(text).toContain(green);
      expect(text).not.toMatch(pink);
    }
  });

  it("gives versions saved before the snake colours the default ones", () => {
    const old = JSON.parse(JSON.stringify(sample()));
    delete old.medusas.E.cor;
    delete old.medusas.D.cor;
    const { medusas } = soundSchema.parse(old);
    expect([medusas.E.cor, medusas.D.cor]).toEqual(["", "rosa"]);
  });

  it("puts input 1 in the chosen corner", () => {
    const corners = (in1: SoundData["cfg"]["in1"]) => {
      const r = rearRows({ ...sample(), cfg: { ...sample().cfg, in1 } });
      return [r[0][0], r[0][15], r[1][0], r[1][15]].map((c) => c.input);
    };
    expect(corners("cima-esquerda")).toEqual(["1", "16", "17", "32"]);
    expect(corners("cima-direita")).toEqual(["16", "1", "32", "17"]);
    expect(corners("baixo-esquerda")).toEqual(["17", "32", "1", "16"]);
    expect(corners("baixo-direita")).toEqual(["32", "17", "16", "1"]);
  });

  it("leaves the blank templates without channels, keeping the church's own snakes", () => {
    const d = sample();
    d.medusas.D = { nome: "Direita", in: 3, out: 1, off: "02", cor: "" };
    expect(snakeCells(withoutPatch(d), "D").map((c) => [c.connector, c.kind, c.name])).toEqual([["01D", "in", ""], ["02D", "off", ""], ["03D", "in", ""], ["AUX1D", "out", ""]]);
    const text = pdfText(renderSoundPdf("modelo-medusas", d).bytes);
    expect(text).toContain("(03D)");
    expect(text).not.toContain("Voz 1");
    expect(pdfText(renderSoundPdf("modelo-traseira", d).bytes)).not.toContain("05E");
  });
});

describe("PDFs", () => {
  it("recognises only known kinds", () => {
    expect(PDF_KINDS.every(isPdfKind)).toBe(true);
    expect(isPdfKind("../etc")).toBe(false);
  });

  it("renders every PDF with the right page count and orientation", () => {
    const d = sample();
    const pages = (kind: (typeof PDF_KINDS)[number]) => (pdfText(renderSoundPdf(kind, d).bytes).match(/\/Type \/Page\b/g) ?? []).length;
    expect(pdfText(renderSoundPdf("etiqueta", d).bytes).startsWith("%PDF")).toBe(true);
    expect(pages("medusas")).toBe(1);
    expect(pages("traseira")).toBe(1);
    expect(pages("resumo")).toBe(2); // one sheet, front and back
    expect(pages("calibracao")).toBe(1);
    expect(pages("modelo-medusas")).toBe(1);
    const box = (kind: (typeof PDF_KINDS)[number]) => {
      const m = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdfText(renderSoundPdf(kind, d).bytes))!;
      return [Number(m[1]), Number(m[2])];
    };
    // A4 landscape label sheet: 297 × 210 mm = 841.89 × 595.28 pt
    expect(box("etiqueta")[0]).toBeCloseTo(841.89, 1);
    expect(box("etiqueta")[1]).toBeCloseTo(595.28, 1);
    // A4 portrait summary
    expect(box("resumo")[0]).toBeCloseTo(595.28, 1);
    expect(box("resumo")[1]).toBeCloseTo(841.89, 1);
  });

  it("keeps the summary on one sheet, with colour, detail and patch, even with long texts", () => {
    const d = sample();
    d.faders = d.faders.map(() => d.faders[0]);
    d.faders[0] = { ...d.faders[0], a: { ...d.faders[0].a, n: "N".repeat(60), t: "d".repeat(60), in: "ST1-2" } };
    d.mixes = d.mixes.map(() => ({ nome: "m".repeat(60) }));
    d.fx = d.fx.map(() => ({ zona: "z".repeat(40), tipo: "t".repeat(60), quem: "q".repeat(100) }));
    d.mtx = d.mtx.map(() => ({ uso: "u".repeat(100) }));
    const text = pdfText(renderSoundPdf("resumo", d).bytes);
    expect(text.match(/\/Type \/Page\b/g)).toHaveLength(2);
    expect(text).toContain("0.94 0.4 0.58 rg"); // rosa
    expect(text).toContain("(Pessoa A)");
    expect(text).toContain("(IN 1)");
    expect(text).toContain("(ST1-2)");
  });

  it("names numbered desk inputs IN n and leaves the others as typed", () => {
    expect(["5", "ST1-2", "FX1", ""].map(inputLabel)).toEqual(["IN 5", "ST1-2", "FX1", ""]);
  });

  it("draws the label's colour stripe only on the cell that has a microphone colour", () => {
    const d = sample();
    // rosa = #f06595 → 0.94 0.4 0.58 rg, drawn once
    expect(pdfText(renderSoundPdf("etiqueta", d).bytes).match(/0\.94 0\.4 0\.58 rg/g)).toHaveLength(1);
    d.faders[0].a.cor = "";
    expect(pdfText(renderSoundPdf("etiqueta", d).bytes)).not.toContain("0.94 0.4 0.58 rg");
  });

  it("puts the version date in the footer only when given", () => {
    const d = sample();
    expect(pdfText(renderSoundPdf("resumo", d).bytes)).not.toContain("20/12/2026");
    expect(pdfText(renderSoundPdf("resumo", d, "20/12/2026").bytes)).toContain("20/12/2026");
  });
});

describe("sound versions (R19)", () => {
  let db: Db;
  beforeEach(async () => {
    db = await createPgliteDb();
  });

  it("starts empty", async () => {
    expect(await repo.getSoundVersion(db)).toBeNull();
    expect(await repo.listSoundVersions(db)).toEqual([]);
  });

  it("saves a new version each time, newest first, with who saved it and a note", async () => {
    const d1 = sample();
    const d2 = sample();
    d2.mixes[0].nome = "Monitor chão";
    await repo.saveSoundVersion(db, { data: d1, savedBy: "lider@example.test", note: "primeira", now: new Date("2026-12-01T12:00:00Z") });
    await repo.saveSoundVersion(db, { data: d2, savedBy: "outra@example.test", now: new Date("2026-12-02T12:00:00Z") });

    const list = await repo.listSoundVersions(db);
    expect(list.map((v) => [v.savedBy, v.note])).toEqual([
      ["outra@example.test", null],
      ["lider@example.test", "primeira"],
    ]);
    expect((await repo.getSoundVersion(db))!.data.mixes[0].nome).toBe("Monitor chão");
    expect((await repo.getSoundVersion(db, list[1].id))!.data.mixes[0].nome).toBe("");
  });

  it("restoring creates a new version with the old content and deletes nothing", async () => {
    const old = sample();
    const newer = sample();
    newer.mixes[0].nome = "Mudou";
    const first = await repo.saveSoundVersion(db, { data: old, savedBy: "a@example.test", now: new Date("2026-12-01T12:00:00Z") });
    const second = await repo.saveSoundVersion(db, { data: newer, savedBy: "a@example.test", now: new Date("2026-12-02T12:00:00Z") });

    const restored = await repo.restoreSoundVersion(db, first.id, "b@example.test", new Date("2026-12-03T12:00:00Z"));
    expect(restored).toMatchObject({ savedBy: "b@example.test", note: `Restaurada da versão ${first.id}` });

    const list = await repo.listSoundVersions(db);
    expect(list.map((v) => v.id)).toEqual([restored!.id, second.id, first.id]);
    expect((await repo.getSoundVersion(db))!.data).toEqual(old);
    // The versions that were there are untouched
    expect((await repo.getSoundVersion(db, second.id))!.data).toEqual(newer);
    expect((await repo.getSoundVersion(db, first.id))!.data).toEqual(old);
  });

  it("restoring a version that does not exist stores nothing", async () => {
    expect(await repo.restoreSoundVersion(db, 99, "a@example.test", new Date())).toBeNull();
    expect(await repo.listSoundVersions(db)).toEqual([]);
  });
});
