import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { getSoundVersion, shareLinkValid } from "@/data/repo";
import { defaultSound, deskInputs, outputsOfMix, sideB } from "@/domain/sound";
import { PdfLinks } from "../pdf-links";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Som",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The sound area for a visitor with a leader's secret link (R20): the
 *  current data and the PDFs. No header, forms, versions or e-mails. */
export default async function PublicSoundPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getDb();
  if (!(await shareLinkValid(db, token))) notFound();
  const data = (await getSoundVersion(db))?.data ?? defaultSound();
  const inputs = deskInputs(data).filter((i) => i.connector || i.names.length);

  return (
    <>
      <h1>Som</h1>
      <section className="card" aria-label="PDFs">
        <h2>PDFs</h2>
        <PdfLinks base={`/som/${token}/pdf`} />
      </section>
      <section className="card" aria-label="Faders">
        <h2>Faders</h2>
        <table>
          <thead>
            <tr><th>Fader</th><th>Página A</th><th>Página B</th></tr>
          </thead>
          <tbody>
            {data.faders.map((f, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{[f.a.n, f.a.t].filter(Boolean).join(" · ")}</td>
                <td>{f.same ? <span className="muted">= A</span> : [sideB(f).n, sideB(f).t].filter(Boolean).join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card" aria-label="Mixes">
        <h2>Mixes</h2>
        <ul>
          {data.mixes.map((m, i) => (
            <li key={i}>
              Mix {i + 1}{m.nome && `: ${m.nome}`}
              {outputsOfMix(data, i + 1).length > 0 && <span className="muted"> · sai por {outputsOfMix(data, i + 1).join(", ")}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="card" aria-label="Entradas da mesa">
        <h2>Entradas da mesa</h2>
        {inputs.length === 0 && <p className="muted">Nada cadastrado.</p>}
        <ul>
          {inputs.map((i) => (
            <li key={i.input}>IN {i.input} ← {i.connector || "sem conector"} · {i.names.join(" / ")}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
