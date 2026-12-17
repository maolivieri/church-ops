import { describe, expect, it } from "vitest";
import { chartForEvent, transposeChart } from "@/domain/chart";

describe("transposeChart (R17)", () => {
  it("moves every chord from G to A by two semitones, lyrics intact", () => {
    const chart = "G      D/F#   Em7   Csus4\nGrande é o Senhor\nCmaj7  Am7  D7";
    expect(transposeChart(chart, "G", "A")).toBe("A      E/G#   F#m7  Dsus4\nGrande é o Senhor\nDmaj7  Bm7  E7");
  });

  it("leaves the chart as registered when the key is the same", () => {
    expect(transposeChart("G  C  D", "G", "G")).toBe("G  C  D");
  });

  it("spells with flats for a flat target key and sharps otherwise", () => {
    expect(transposeChart("A  D  E", "A", "F")).toBe("F  Bb C");
    expect(transposeChart("C  F", "C", "G")).toBe("G  C");
    expect(transposeChart("C", "C", "Bb")).toBe("Bb");
    expect(transposeChart("Am", "Am", "Dm")).toBe("Dm");
    expect(transposeChart("C", "C", "A")).toBe("A");
  });

  it("transposes the slash bass note", () => {
    expect(transposeChart("C/E  G/B", "C", "D")).toBe("D/F# A/C#");
  });

  it("does not touch lyric lines that start with chord-like words", () => {
    const lyric = "A paz de Deus\nEm casa estamos\nBem perto";
    expect(transposeChart(lyric, "G", "A")).toBe(lyric);
  });

  it("returns the chart unchanged without a usable key", () => {
    expect(transposeChart("G C", null, "A")).toBe("G C");
    expect(transposeChart("G C", "G", null)).toBe("G C");
  });

  it("keeps empty lines", () => {
    expect(transposeChart("G\n\nC", "G", "A")).toBe("A\n\nD");
  });
});

describe("chartForEvent (R17)", () => {
  it("shows nothing for a song without a chart", () => {
    expect(chartForEvent(null, "G", "A")).toBeNull();
    expect(chartForEvent("  ", "G", "A")).toBeNull();
  });

  it("transposes to the event key", () => {
    expect(chartForEvent("G", "G", "A")).toEqual({ text: "A", warning: null });
  });

  it("shows the chart as registered, with a notice, when a key is missing", () => {
    expect(chartForEvent("G", null, "A")).toMatchObject({ text: "G", warning: expect.stringContaining("tom da música") });
    expect(chartForEvent("G", "G", null)).toMatchObject({ text: "G", warning: expect.stringContaining("culto") });
  });
});
