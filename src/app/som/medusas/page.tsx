import { MEDUSAS } from "@/domain/sound";
import { SnakePanel } from "../panels";
import { PrintLink } from "../print-link";
import { SoundTabs } from "../tabs";
import { soundForLeader } from "../view-data";

export const dynamic = "force-dynamic";

/** The two stage snakes, drawn like the boxes, with what is plugged in each. */
export default async function SnakesPage() {
  const data = await soundForLeader();
  return (
    <div className="wide-editor">
      <h1>Medusas</h1>
      <SoundTabs current="/som/medusas" />
      <div className="my-4 flex flex-wrap gap-2">
        <PrintLink href="/som/pdf/medusas">Imprimir com os patches</PrintLink>
        <PrintLink outline href="/som/pdf/modelo-medusas">Imprimir em branco</PrintLink>
      </div>
      <p className="muted mb-4">Vista de frente, com o cabo embaixo. Cinza = entrada (vai para a mesa); laranja = saída AUX (vem da mesa). A cor de cada medusa é escolhida em “Canais e patches”.</p>
      <div className="flex flex-wrap gap-8">
        {MEDUSAS.map((id) => <SnakePanel key={id} data={data} id={id} />)}
      </div>
    </div>
  );
}
