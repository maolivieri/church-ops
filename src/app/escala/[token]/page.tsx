import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { publicSchedule, shareLinkValid } from "@/data/repo";
import { formatDay } from "@/domain/dates";
import { ChartView } from "../../chart-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Escala",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const today = () => new Date().toISOString().slice(0, 10);

/** Public, read-only schedule behind a leader's secret link (R12). Names and
 *  open places only: no forms, no links, no e-mails, no warnings. */
export default async function PublicSchedulePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getDb();
  if (!(await shareLinkValid(db, token))) notFound();
  const events = await publicSchedule(db, today());

  return (
    <>
      <h1>Escala</h1>
      {events.length === 0 && <p className="muted">Nenhum culto a partir de hoje.</p>}
      {events.map((e) => (
        <section key={e.id} className="card" aria-label={e.title}>
          <h2>{e.title}</h2>
          <p className="muted">{formatDay(e.date)} · {e.time}</p>
          {e.songs.length > 0 && (
            <div>
              <h3>Repertório</h3>
              <ol>
                {e.songs.map((s, i) => (
                  <li key={i}>
                    {s.title}
                    {s.key && <span className="muted"> · tom {s.key}</span>}
                    <ChartView chart={s.chart} title={s.title} />
                  </li>
                ))}
              </ol>
            </div>
          )}
          {e.ministries.map((m) => (
            <div key={m.name}>
              <h3>{m.name}</h3>
              <ul>
                {m.roles.map((r) => (
                  <li key={r.name}>
                    <strong>{r.name}:</strong>
                    <ul>
                      {r.people.map((p, i) => <li key={`p${i}`}>{p}</li>)}
                      {Array.from({ length: r.open }, (_, i) => (
                        <li key={`o${i}`} className="muted">vaga aberta</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
