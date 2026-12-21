import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getSoundVersion, listSoundVersions, shareLinkForLeader } from "@/data/repo";
import {
  EXTRA_OUTPUT_ROWS,
  FADERS,
  FX_COUNT,
  MATRIXES,
  MEDUSAS,
  MIC_COLORS,
  MIXES,
  defaultSound,
  field,
  formatVersionDate,
  soundWarnings,
  type Side,
} from "@/domain/sound";
import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { restoreSound, saveSound } from "../actions";
import { appUrl } from "../mailer";
import { Flash, type SearchParams } from "../flash";
import { pageLeader } from "../session";
import { PdfLinks } from "./pdf-links";

export const dynamic = "force-dynamic";

function ColorSelect({ name, value, label }: { name: string; value: string; label: string }) {
  return (
    <Select name={name} defaultValue={value} aria-label={label}>
      <option value="">sem cor</option>
      {Object.keys(MIC_COLORS).map((c) => <option key={c} value={c}>{c}</option>)}
    </Select>
  );
}

function SideCells({ i, part, side }: { i: number; part: "a" | "b"; side: Side }) {
  const P = part.toUpperCase();
  const l = (what: string) => `Fader ${i + 1} ${P} · ${what}`;
  return (
    <>
      <TableCell><Input name={field.fader(i, part, "n")} defaultValue={side.n} aria-label={l("nome")} size={14} /></TableCell>
      <TableCell><Input name={field.fader(i, part, "t")} defaultValue={side.t} aria-label={l("detalhe")} size={12} /></TableCell>
      <TableCell><ColorSelect name={field.fader(i, part, "cor")} value={side.cor} label={l("cor do microfone")} /></TableCell>
      <TableCell><Input name={field.fader(i, part, "in")} defaultValue={side.in} aria-label={l("entrada da mesa")} size={5} /></TableCell>
      <TableCell><Input name={field.fader(i, part, "con")} defaultValue={side.con} aria-label={l("conector")} size={5} /></TableCell>
    </>
  );
}

/** Sound area for leaders (R11, R18–R20): edit, save as a new version, list and
 *  restore versions, download PDFs. */
export default async function SoundPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const leader = await pageLeader();
  if (!leader) redirect(`/entrar?${new URLSearchParams({ error: "Entre como líder para abrir a área de som." })}`);
  const db = await getDb();
  const [current, versions, token] = await Promise.all([getSoundVersion(db), listSoundVersions(db), shareLinkForLeader(db, leader.id)]);
  const data = current?.data ?? defaultSound();
  const warnings = soundWarnings(data);
  const rows = data.saidas.length + EXTRA_OUTPUT_ROWS;

  return (
    <>
      <h1>Som</h1>
      <Flash {...flash} />

      <CardSection aria-label="Link de leitura">
        <strong>Link para a equipe de som (só leitura)</strong>
        {token ? (
          <p>
            <Input readOnly aria-label="Link do som" value={`${appUrl()}/som/${token}`} size={60} className="max-w-full" />
          </p>
        ) : (
          <p className="muted">É o mesmo link da escala: gere um em “Cultos e eventos”.</p>
        )}
      </CardSection>

      <CardSection aria-label="PDFs">
        <h2>PDFs da versão atual</h2>
        <PdfLinks base="/som/pdf" />
      </CardSection>

      {warnings.length > 0 && (
        <CardSection aria-label="Avisos do patch">
          <h2>Avisos do patch</h2>
          <ul>{warnings.map((w) => <li key={w} className="tag warning">{w}</li>)}</ul>
          <p className="muted">Os avisos não impedem salvar.</p>
        </CardSection>
      )}

      <form action={saveSound} className="wide-editor">
        <CardSection aria-label="Etiqueta da mesa">
          <h2>Etiqueta da mesa</h2>
          <div className="row">
            <label>Distância entre faders (mm) <Input name="cfg.w" type="number" step="0.1" defaultValue={data.cfg.w} size={5} /></label>
            <label>Altura (mm) <Input name="cfg.h" type="number" step="0.5" defaultValue={data.cfg.h} size={5} /></label>
            <label>Fonte linha 1 (pt) <Input name="cfg.f1" type="number" step="0.5" defaultValue={data.cfg.f1} size={4} /></label>
            <label>Fonte linha 2 (pt) <Input name="cfg.f2" type="number" step="0.5" defaultValue={data.cfg.f2} size={4} /></label>
            <label>Correção da impressora (%) <Input name="cfg.k" type="number" step="0.1" defaultValue={data.cfg.k} size={5} /></label>
            <label>Vão entre os faders 16 e 17 (mm) <Input name="cfg.gap" type="number" step="0.5" defaultValue={data.cfg.gap} size={5} /></label>
          </div>
          <p className="muted">Imprima em “Tamanho real / 100%”. Marque “A = B” quando o canal é igual nas duas páginas (célula inteira).</p>
        </CardSection>

        <CardSection aria-label="Faders">
          <h2>Faders</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fader</TableHead>
                <TableHead>A · nome</TableHead><TableHead>A · detalhe</TableHead><TableHead>A · cor</TableHead><TableHead>A · entrada</TableHead><TableHead>A · conector</TableHead>
                <TableHead>A = B</TableHead>
                <TableHead>B · nome</TableHead><TableHead>B · detalhe</TableHead><TableHead>B · cor</TableHead><TableHead>B · entrada</TableHead><TableHead>B · conector</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.faders.slice(0, FADERS).map((f, i) => (
                <TableRow key={i}>
                  <TableCell><strong>{i + 1}</strong></TableCell>
                  <SideCells i={i} part="a" side={f.a} />
                  <TableCell>
                    <input type="checkbox" name={field.fader(i, "same")} defaultChecked={f.same} aria-label={`Fader ${i + 1} · A = B`} />
                  </TableCell>
                  <SideCells i={i} part="b" side={f.b} />
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="muted">Com “A = B” marcado, a página B copia a A ao salvar. Entrada: 1–32, ST1-2, FX1… Conector: 05E, 12D…</p>
        </CardSection>

        <CardSection aria-label="Medusas">
          <h2>Medusas</h2>
          {MEDUSAS.map((m) => (
            <div className="row" key={m}>
              <label>Nome <Input name={field.medusa(m, "nome")} defaultValue={data.medusas[m].nome} aria-label={`Medusa ${m} · nome`} /></label>
              <label>Entradas <Input name={field.medusa(m, "in")} type="number" defaultValue={data.medusas[m].in} size={3} aria-label={`Medusa ${m} · entradas`} /></label>
              <label>Saídas <Input name={field.medusa(m, "out")} type="number" defaultValue={data.medusas[m].out} size={3} aria-label={`Medusa ${m} · saídas`} /></label>
              <label>Inativos <Input name={field.medusa(m, "off")} defaultValue={data.medusas[m].off} size={14} aria-label={`Medusa ${m} · conectores inativos`} /></label>
            </div>
          ))}
          <h3>Saídas (AUX)</h3>
          <Table>
            <TableHeader>
              <TableRow><TableHead>Conector</TableHead><TableHead>Nome no palco</TableHead><TableHead>Origem (Mix n / MTX n)</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: rows }, (_, i) => {
                const s = data.saidas[i];
                return (
                  <TableRow key={i}>
                    <TableCell><Input name={field.saida(i, "con")} defaultValue={s?.con ?? ""} aria-label={`Saída ${i + 1} · conector`} size={8} /></TableCell>
                    <TableCell><Input name={field.saida(i, "nome")} defaultValue={s?.nome ?? ""} aria-label={`Saída ${i + 1} · nome`} /></TableCell>
                    <TableCell><Input name={field.saida(i, "origem")} defaultValue={s?.origem ?? ""} aria-label={`Saída ${i + 1} · origem`} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="muted">Para remover uma saída, apague os três campos da linha. Conector das saídas: AUX4E, AUX1D…</p>
        </CardSection>

        <CardSection aria-label="Mixes, efeitos e matrix">
          <h2>Mixes, efeitos e matrix</h2>
          <div className="row">
            {Array.from({ length: MIXES }, (_, i) => (
              <label key={i}>Mix {i + 1} <Input name={field.mix(i)} defaultValue={data.mixes[i].nome} aria-label={`Mix ${i + 1} · nome`} size={14} /></label>
            ))}
          </div>
          {Array.from({ length: FX_COUNT }, (_, i) => (
            <div className="row" key={i}>
              <strong>FX{i + 1}</strong>
              <Input name={field.fx(i, "zona")} defaultValue={data.fx[i].zona} aria-label={`FX${i + 1} · zona`} placeholder="Zona" />
              <Input name={field.fx(i, "tipo")} defaultValue={data.fx[i].tipo} aria-label={`FX${i + 1} · tipo`} placeholder="Tipo" />
              <Input name={field.fx(i, "quem")} defaultValue={data.fx[i].quem} aria-label={`FX${i + 1} · quem envia`} placeholder="Quem envia" />
            </div>
          ))}
          <div className="row">
            {Array.from({ length: MATRIXES }, (_, i) => (
              <label key={i}>MTX{i + 1} <Input name={field.mtx(i)} defaultValue={data.mtx[i].uso} aria-label={`MTX${i + 1} · uso`} size={14} /></label>
            ))}
          </div>
        </CardSection>

        <div className="row">
          <Input name="note" placeholder="Nota da versão (opcional)" aria-label="Nota da versão" size={40} maxLength={200} />
          <Button>Salvar nova versão</Button>
        </div>
      </form>

      <CardSection aria-label="Versões">
        <h2>Versões</h2>
        {versions.length === 0 && <p className="muted">Nenhuma versão salva ainda.</p>}
        <ul>
          {versions.map((v, i) => (
            <li key={v.id}>
              <strong>Versão {v.id}</strong>
              {i === 0 && <span className="muted"> (atual)</span>} · {formatVersionDate(v.createdAt)} · {v.savedBy}
              {v.note && <span className="muted"> · {v.note}</span>}
              {i > 0 && (
                <>
                  {" "}
                  <details>
                    <summary>PDFs da versão {v.id}</summary>
                    <PdfLinks base="/som/pdf" version={v.id} />
                  </details>
                  <form action={restoreSound} className="inline">
                    <input type="hidden" name="versionId" value={v.id} />
                    <Button variant="link" size="inline" aria-label={`Restaurar versão ${v.id}`}>restaurar</Button>
                  </form>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="muted">Restaurar cria uma nova versão com o conteúdo da antiga; nada é apagado.</p>
      </CardSection>
    </>
  );
}
