import { MEDUSAS, MIC_COLORS, outputsOfMix, sideB, type Side } from "@/domain/sound";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RearPanel, SnakePanel } from "../panels";
import { PrintLink } from "../print-link";
import { SoundTabs } from "../tabs";
import { soundForLeader } from "../view-data";

export const dynamic = "force-dynamic";

function Cells({ side }: { side: Side }) {
  return (
    <>
      <TableCell>
        {side.cor && <span title={side.cor} className="mr-2 inline-block size-3 rounded-full border border-slate-400" style={{ background: MIC_COLORS[side.cor] }} />}
        {side.n}
        {side.t && <span className="muted"> · {side.t}</span>}
      </TableCell>
      <TableCell>{side.in}</TableCell>
      <TableCell>{side.con}</TableCell>
    </>
  );
}

/** Everything on one page: channels, mixes, effects, snakes and the back of the desk. */
export default async function SummaryPage() {
  const data = await soundForLeader();
  return (
    <div className="wide-editor">
      <h1>Resumo do som</h1>
      <SoundTabs current="/som/resumo" />
      <div className="my-4 flex flex-wrap items-center gap-3">
        <PrintLink href="/som/pdf/resumo">Imprimir resumo</PrintLink>
        <span className="muted">Uma folha A4, frente e verso.</span>
      </div>

      <section aria-label="Canais">
        <h2 className="mb-2">Canais</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fader</TableHead>
              <TableHead>Página A</TableHead><TableHead>Entrada</TableHead><TableHead>Medusa</TableHead>
              <TableHead>Página B</TableHead><TableHead>Entrada</TableHead><TableHead>Medusa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.faders.map((f, i) => (
              <TableRow key={i}>
                <TableCell><strong>{i + 1}</strong></TableCell>
                <Cells side={f.a} />
                {f.same ? <TableCell colSpan={3} className="muted">{f.a.n && "= A"}</TableCell> : <Cells side={sideB(f)} />}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <div className="my-6 grid gap-6 md:grid-cols-3">
        <section aria-label="Mixes">
          <h2 className="mb-2">Mixes</h2>
          <ul>
            {data.mixes.map((m, i) => {
              const out = outputsOfMix(data, i + 1).join(", ");
              return <li key={i}>Mix {i + 1}{m.nome && `: ${m.nome}`}{out && <span className="muted"> · sai por {out}</span>}</li>;
            })}
          </ul>
        </section>
        <section aria-label="Efeitos">
          <h2 className="mb-2">Efeitos</h2>
          <ul>{data.fx.map((f, i) => <li key={i}>FX{i + 1}{[f.tipo, f.zona, f.quem].some(Boolean) && `: ${[f.tipo, f.zona, f.quem].filter(Boolean).join(" · ")}`}</li>)}</ul>
        </section>
        <section aria-label="Matrix">
          <h2 className="mb-2">Matrix</h2>
          <ul>{data.mtx.map((m, i) => <li key={i}>MTX{i + 1}{m.uso && `: ${m.uso}`}</li>)}</ul>
        </section>
      </div>

      <div className="mb-6 flex flex-wrap gap-8">
        {MEDUSAS.map((id) => <SnakePanel key={id} data={data} id={id} />)}
      </div>
      <h2 className="mb-2">Traseira da mesa</h2>
      <RearPanel data={data} />
    </div>
  );
}
