import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, type Db } from "@/db/client";
import * as repo from "@/data/repo";
import {
  FADERS,
  cellSize,
  cellX,
  defaultSound,
  formatVersionDate,
  offInputs,
  outputsOfMix,
  snakeCells,
  soundFromFields,
  soundSchema,
  soundWarnings,
  tapePieces,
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
    d.medusas.D = { nome: "Direita", in: 3, out: 2, off: "02" };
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
    const d = defaultSound();
    const f: Record<string, string> = {
      "cfg.w": String(d.cfg.w),
      "cfg.h": String(d.cfg.h),
      "cfg.f1": String(d.cfg.f1),
      "cfg.f2": String(d.cfg.f2),
      "cfg.k": String(d.cfg.k),
      "cfg.gap": String(d.cfg.gap),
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
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.faders[0].b.n).toBe("Voz 1");
    expect(r.data.faders[0].a.con).toBe("01E");
    expect(r.data.saidas).toEqual([{ con: "AUX1D", nome: "In-ear", origem: "" }]);
  });

  it("refuses sizes outside the limits with a readable message", () => {
    const r = soundFromFields(fields({ "cfg.w": "3" }));
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.errors[0]).toContain("Distância entre faders");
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
    expect(pages("patches")).toBe(2);
    expect(pages("calibracao")).toBe(1);
    expect(pages("modelo-patches")).toBe(2);
    const box = (kind: (typeof PDF_KINDS)[number]) => {
      const m = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdfText(renderSoundPdf(kind, d).bytes))!;
      return [Number(m[1]), Number(m[2])];
    };
    // A4 landscape label sheet: 297 × 210 mm = 841.89 × 595.28 pt
    expect(box("etiqueta")[0]).toBeCloseTo(841.89, 1);
    expect(box("etiqueta")[1]).toBeCloseTo(595.28, 1);
    // A4 portrait general sheet
    expect(box("geral")[0]).toBeCloseTo(595.28, 1);
    expect(box("geral")[1]).toBeCloseTo(841.89, 1);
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
    expect(pdfText(renderSoundPdf("geral", d).bytes)).not.toContain("20/12/2026");
    expect(pdfText(renderSoundPdf("geral", d, "20/12/2026").bytes)).toContain("20/12/2026");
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
