const LABELS: [string, string][] = [
  ["etiqueta", "Etiqueta da mesa"],
  ["medusas", "Medusas"],
  ["traseira", "Traseira da mesa"],
  ["resumo", "Resumo"],
  ["modelo-etiqueta-ab", "Em branco: etiqueta dividida A/B"],
  ["modelo-etiqueta", "Em branco: etiqueta inteira"],
  ["modelo-medusas", "Em branco: medusas"],
  ["modelo-traseira", "Em branco: traseira da mesa"],
  ["calibracao", "Calibração da etiqueta"],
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
