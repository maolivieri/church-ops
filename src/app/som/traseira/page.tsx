import { INPUT1_CORNERS, field } from "@/domain/sound";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { saveSoundConfig } from "../../actions";
import { Flash, type SearchParams } from "../../flash";
import { RearPanel } from "../panels";
import { PrintLink } from "../print-link";
import { SoundTabs } from "../tabs";
import { soundForLeader } from "../view-data";

export const dynamic = "force-dynamic";

/** The back of the desk: desk input ← snake connector, without channel names. */
export default async function RearPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const data = await soundForLeader();
  return (
    <div className="wide-editor">
      <h1>Traseira da mesa</h1>
      <SoundTabs current="/som/traseira" />
      <Flash {...flash} />
      <div className="my-4 flex flex-wrap gap-2">
        <PrintLink href="/som/pdf/traseira">Imprimir com os patches</PrintLink>
        <PrintLink outline href="/som/pdf/modelo-traseira">Imprimir em branco</PrintLink>
      </div>
      <p className="muted mb-4">Si Expression 3 vista por trás. Em cima, a entrada da mesa; no quadro, o conector da medusa: branco = esquerda, azul = direita.</p>
      <RearPanel data={data} />
      <form action={saveSoundConfig} className="mt-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="view" value="traseira" />
        <label className="flex flex-col gap-1 text-sm">
          Onde fica a entrada 1, olhando por trás
          <Select key={data.cfg.in1} name={field.cfg("in1")} defaultValue={data.cfg.in1}>
            {Object.entries(INPUT1_CORNERS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </Select>
        </label>
        <Button variant="outline">Salvar posição</Button>
      </form>
    </div>
  );
}
