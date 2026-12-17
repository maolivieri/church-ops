import type { ShownChart } from "@/domain/chart";

/** A song's chord chart, collapsed by default; works without JavaScript (R17). */
export function ChartView({ chart, title }: { chart: ShownChart | null; title: string }) {
  if (!chart) return null;
  return (
    <details className="chart">
      <summary aria-label={`Cifra de ${title}`}>Cifra</summary>
      {chart.warning && <p className="tag warning">{chart.warning}</p>}
      <pre>{chart.text}</pre>
    </details>
  );
}
