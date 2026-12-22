import { MEDUSAS, MIC_COLORS, inputLabel, outputsOfMix, sideB, snakeLegend, type Side, type SoundData } from "@/domain/sound";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Connector, RearPanel, SnakePanel } from "../panels";
import { PrintLink } from "../print-link";
import { SoundTabs } from "../tabs";
import { soundForLeader } from "../view-data";

export const dynamic = "force-dynamic";

/** Colour bar, name over detail; then desk input over snake connector. */
function Cells({ data, side }: { data: SoundData; side: Side }) {
  return (
    <>
      <TableCell className="py-1.5">
        <div className="flex min-h-10 items-stretch gap-2">
          <span
            title={side.cor || undefined}
            className={cn("w-2 shrink-0 rounded-sm", side.cor && "border border-slate-400")}
            style={side.cor ? { background: MIC_COLORS[side.cor] } : undefined}
          />
          <div className="flex flex-col justify-center leading-tight">
            <strong className="text-base">{side.n}</strong>
            {side.t && <span className="muted text-xs">{side.t}</span>}
          </div>
        </div>
      </TableCell>
      <TableCell className="py-1.5 leading-tight whitespace-nowrap">
        {side.in && <strong className="block">{inputLabel(side.in)}</strong>}
        {side.con && <span className="muted block text-xs"><Connector data={data} name={side.con} /></span>}
      </TableCell>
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
        <span className="muted">Uma folha A4, frente e verso. {snakeLegend(data)}</span>
      </div>

      <div className="mb-6 grid items-start gap-6 min-[1200px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Canais" className="min-w-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">Fader</TableHead>
                <TableHead>Página A</TableHead><TableHead className="w-20">Patch</TableHead>
                <TableHead>Página B</TableHead><TableHead className="w-20">Patch</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.faders.map((f, i) => (
                <TableRow key={i}>
                  <TableCell className="py-1.5"><strong className="text-base">{i + 1}</strong></TableCell>
                  <Cells data={data} side={f.a} />
                  {f.same ? <TableCell colSpan={2} className="muted py-1.5">{f.a.n && "= A"}</TableCell> : <Cells data={data} side={sideB(f)} />}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <div className="grid min-w-0 gap-6">
          <section aria-label="Mixes">
            <Table>
              <TableHeader><TableRow><TableHead className="w-14">Mix</TableHead><TableHead>Nome</TableHead><TableHead>Sai por</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.mixes.map((m, i) => (
                  <TableRow key={i}><TableCell><strong>{i + 1}</strong></TableCell><TableCell>{m.nome}</TableCell><TableCell><span className="flex flex-wrap gap-1">{outputsOfMix(data, i + 1).map((con) => <Connector key={con} data={data} name={con} />)}</span></TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
          <section aria-label="Efeitos">
            <Table>
              <TableHeader><TableRow><TableHead className="w-14">FX</TableHead><TableHead>Tipo / zona</TableHead><TableHead>Quem envia</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.fx.map((f, i) => (
                  <TableRow key={i}><TableCell><strong>FX{i + 1}</strong></TableCell><TableCell>{f.tipo}{f.zona && ` (${f.zona})`}</TableCell><TableCell>{f.quem}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
          <section aria-label="Matrix">
            <Table>
              <TableHeader><TableRow><TableHead className="w-14">Matrix</TableHead><TableHead>Uso</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.mtx.map((m, i) => (
                  <TableRow key={i}><TableCell><strong>MTX{i + 1}</strong></TableCell><TableCell>{m.uso}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-8">
        {MEDUSAS.map((id) => <SnakePanel key={id} data={data} id={id} />)}
      </div>
      <h2 className="mb-2">Traseira da mesa</h2>
      <RearPanel data={data} />
    </div>
  );
}
