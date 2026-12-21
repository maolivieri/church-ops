const LABELS: [string, string][] = [
  ["etiqueta", "Etiqueta da mesa"],
  ["calibracao", "Calibração da etiqueta"],
  ["geral", "Folha geral"],
  ["patches", "Patches"],
  ["modelo-etiqueta", "Modelo: etiqueta inteira"],
  ["modelo-etiqueta-ab", "Modelo: etiqueta dividida A/B"],
  ["modelo-geral", "Modelo: folha geral"],
  ["modelo-patches", "Modelo: patches"],
];

/** Download links for the PDFs. `base` is `/som/pdf` for leaders and
 *  `/som/<token>/pdf` for visitors; `version` picks an older version. */
export function PdfLinks({ base, version }: { base: string; version?: number }) {
  const q = version ? `?v=${version}` : "";
  return (
    <ul className="pdf-links">
      {LABELS.map(([kind, label]) => (
        <li key={kind}>
          <a href={`${base}/${kind}${q}`} target="_blank" rel="noreferrer">{label} (PDF)</a>
        </li>
      ))}
    </ul>
  );
}
