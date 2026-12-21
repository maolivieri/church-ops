import { getDb } from "@/db/client";
import { listMinistries } from "@/data/repo";
import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createMinistry, createRole } from "../actions";
import { Flash, type SearchParams } from "../flash";
import { pageLeader } from "../session";

export const dynamic = "force-dynamic";

export default async function MinistriesPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const [ministries, leader] = await Promise.all([listMinistries(await getDb()), pageLeader()]);
  const canEdit = !!leader;
  return (
    <>
      <h1>Ministérios</h1>
      <Flash {...flash} />
      {canEdit && (
        <form action={createMinistry} className="row">
          <Input name="name" placeholder="Louvor" aria-label="Nome do ministério" required />
          <Button>Criar ministério</Button>
        </form>
      )}
      {ministries.map((m) => (
        <CardSection key={m.id} aria-label={m.name}>
          <h2>{m.name}</h2>
          <ul>
            {m.roles.map((r) => (
              <li key={r.id}>
                {r.name} <span className="muted">· {r.needed} por evento</span>
              </li>
            ))}
          </ul>
          {canEdit && (
            <form action={createRole} className="row">
              <input type="hidden" name="ministryId" value={m.id} />
              <Input name="name" placeholder="Função (ex.: Vocal)" aria-label={`Nova função em ${m.name}`} required />
              <Input name="needed" type="number" min={1} max={20} defaultValue={1} aria-label="Pessoas por evento" className="w-24" />
              <Button>Adicionar função</Button>
            </form>
          )}
        </CardSection>
      ))}
    </>
  );
}
