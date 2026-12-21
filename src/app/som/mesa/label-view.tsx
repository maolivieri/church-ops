"use client";

import { useState } from "react";
import {
  FADERS,
  GAP_AFTER_FADER,
  MIC_COLORS,
  STRIPE_MM,
  configFromFields,
  field,
  sideB,
  tapePieces,
  type Fader,
  type Side,
  type SoundConfig,
} from "@/domain/sound";
import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PrintLink } from "../print-link";

type SizeKey = Exclude<keyof SoundConfig, "in1">;
const MAIN: [SizeKey, string, number][] = [
  ["w", "Largura da etiqueta (mm)", 0.1],
  ["h", "Altura da etiqueta (mm)", 0.5],
];
const MORE: [SizeKey, string, number][] = [
  ["f1", "Fonte do nome (pt)", 0.5],
  ["f2", "Fonte do detalhe (pt)", 0.5],
  ["gap", "Vão entre os faders 16 e 17 (mm)", 0.5],
  ["k", "Correção da impressora (%)", 0.1],
];
const KEYS = [...MAIN, ...MORE].map(([k]) => k);

/** Half of a cell (or all of it, without a page tag), like the PDF draws it. */
function Half({ side, n, page, cfg }: { side: Side; n: number; page: string; cfg: SoundConfig }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden border-t border-black first:border-t-0">
      {side.cor && <div data-color={side.cor} className="shrink-0" style={{ height: `${STRIPE_MM}mm`, background: MIC_COLORS[side.cor] }} />}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center text-center" style={{ padding: "0 0.8mm", lineHeight: 1.12 }}>
        {page && <span className="absolute font-bold text-slate-500" style={{ top: "0.6mm", left: "0.8mm", fontSize: `${Math.max(5, cfg.f1 - 3)}pt` }}>{page}</span>}
        <span className="max-w-full font-bold break-words" style={{ fontSize: `${cfg.f1}pt` }}>{n} {side.n.toUpperCase()}</span>
        {side.t && <span className="max-w-full break-words" style={{ fontSize: `${cfg.f2}pt` }}>{side.t}</span>}
      </div>
    </div>
  );
}

/** Desk label (R20): type the sizes, see the 30 faders in real proportion and
 *  print, filled in or blank. Prints what is on screen, saved or not. */
export function LabelView({ faders, saved, save }: { faders: Fader[]; saved: SoundConfig; save: (form: FormData) => Promise<void> }) {
  const [values, setValues] = useState(() => Object.fromEntries(KEYS.map((k) => [k, String(saved[k])])) as Record<SizeKey, string>);
  const parsed = configFromFields((n) => values[n.replace("cfg.", "") as SizeKey] ?? null, saved);
  const cfg = parsed.ok ? parsed.cfg : saved;
  const query = new URLSearchParams(KEYS.map((k) => [field.cfg(k), String(cfg[k])])).toString();
  const pieces = tapePieces(cfg);

  const input = ([k, label, step]: [SizeKey, string, number]) => (
    <label key={k} className="flex flex-col gap-1 text-sm">
      {label}
      <Input name={field.cfg(k)} type="number" step={step} value={values[k]} onChange={(e) => setValues({ ...values, [k]: e.target.value })} className="w-32" />
    </label>
  );
  const strip = (from: number, to: number) => (
    <div className="flex border border-black bg-white text-black" style={{ fontFamily: "Helvetica, Arial, sans-serif" }}>
      {faders.slice(from - 1, to).map((f, i) => (
        <div
          key={from + i}
          data-fader={from + i}
          className="box-border flex shrink-0 flex-col border-l border-dashed border-black first:border-l-0"
          style={{ width: `${cfg.w}mm`, height: `${cfg.h}mm` }}
        >
          <Half side={f.a} n={from + i} page={f.same ? "" : "A"} cfg={cfg} />
          {!f.same && <Half side={sideB(f)} n={from + i} page="B" cfg={cfg} />}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <CardSection aria-label="Medidas">
        <form action={save}>
          <input type="hidden" name="view" value="mesa" />
          <div className="flex flex-wrap items-end gap-4">
            {MAIN.map(input)}
            <Button variant="outline">Salvar medidas</Button>
          </div>
          <details className="mt-3">
            <summary>Fontes, vão e correção da impressora</summary>
            <div className="mt-2 flex flex-wrap gap-4">{MORE.map(input)}</div>
          </details>
        </form>
        {!parsed.ok && <p role="alert" className="mt-2 text-destructive">{parsed.errors.join(" ")} A prévia e a impressão usam as medidas salvas.</p>}
      </CardSection>

      <div className="my-4 flex flex-wrap gap-2">
        <PrintLink href={`/som/pdf/etiqueta?${query}`}>Imprimir com os canais</PrintLink>
        <PrintLink outline href={`/som/pdf/modelo-etiqueta-ab?${query}`}>Imprimir em branco (A/B)</PrintLink>
        <PrintLink outline href={`/som/pdf/modelo-etiqueta?${query}`}>Imprimir em branco (inteira)</PrintLink>
        <PrintLink outline href={`/som/pdf/calibracao?${query}`}>Teste de calibração</PrintLink>
      </div>
      <p className="muted">
        Imprima em “Tamanho real / 100%”.{" "}
        {pieces.length > 1 && `Sai em ${pieces.length} pedaços para caber no A4: faders ${pieces.map((p) => `${p.from}–${p.to}`).join(", ")}.`}
      </p>

      <div role="region" aria-label="Prévia da etiqueta" tabIndex={0} className="mt-3 overflow-x-auto rounded-lg border bg-secondary p-4">
        <div className="flex w-max" style={{ gap: `${cfg.gap}mm` }}>
          {strip(1, GAP_AFTER_FADER)}
          {strip(GAP_AFTER_FADER + 1, FADERS)}
        </div>
      </div>
      <p className="muted mt-2">Célula inteira = igual nas páginas A e B. Dividida = A em cima, B embaixo. A faixa colorida é a cor do microfone.</p>
    </>
  );
}
