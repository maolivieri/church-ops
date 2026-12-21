import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { getSoundVersion, shareLinkValid } from "@/data/repo";
import { defaultSound, deskInputs, outputsOfMix, sideB } from "@/domain/sound";
import { CardSection } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
      <CardSection aria-label="PDFs">
        <h2>PDFs</h2>
        <PdfLinks base={`/som/${token}/pdf`} />
      </CardSection>
      <CardSection aria-label="Faders">
        <h2>Faders</h2>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Fader</TableHead><TableHead>Página A</TableHead><TableHead>Página B</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {data.faders.map((f, i) => (
              <TableRow key={i}>
                <TableCell>{i + 1}</TableCell>
                <TableCell>{[f.a.n, f.a.t].filter(Boolean).join(" · ")}</TableCell>
                <TableCell>{f.same ? <span className="muted">= A</span> : [sideB(f).n, sideB(f).t].filter(Boolean).join(" · ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardSection>
      <CardSection aria-label="Mixes">
        <h2>Mixes</h2>
        <ul>
          {data.mixes.map((m, i) => (
            <li key={i}>
              Mix {i + 1}{m.nome && `: ${m.nome}`}
              {outputsOfMix(data, i + 1).length > 0 && <span className="muted"> · sai por {outputsOfMix(data, i + 1).join(", ")}</span>}
            </li>
          ))}
        </ul>
      </CardSection>
      <CardSection aria-label="Entradas da mesa">
        <h2>Entradas da mesa</h2>
        {inputs.length === 0 && <p className="muted">Nada cadastrado.</p>}
        <ul>
          {inputs.map((i) => (
            <li key={i.input}>IN {i.input} ← {i.connector || "sem conector"} · {i.names.join(" / ")}</li>
          ))}
        </ul>
      </CardSection>
    </>
  );
}
