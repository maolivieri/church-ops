import { getDb } from "@/db/client";
import { listMinistries, volunteerFacts } from "@/data/repo";
import { formatDay } from "@/domain/dates";
import { Button } from "@/components/ui/button";
import { Card, CardSection } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addUnavailability, createVolunteer, removeUnavailability, setVolunteerPassword } from "../actions";
import { Flash, type SearchParams } from "../flash";
import { pageLeader } from "../session";

export const dynamic = "force-dynamic";

export default async function VolunteersPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const db = await getDb();
  const [ministries, volunteers, leader] = await Promise.all([listMinistries(db), volunteerFacts(db), pageLeader()]);
  const canEdit = !!leader;
  const roleName = new Map(ministries.flatMap((m) => m.roles.map((r) => [r.id, `${r.name} (${m.name})`])));

  return (
    <>
      <h1>Voluntários</h1>
      <Flash {...flash} />
      {canEdit && (
        <Card>
          <form action={createVolunteer}>
            <div className="row">
              <Input name="name" placeholder="Nome" aria-label="Nome" required />
              <Input name="email" type="email" placeholder="E-mail (opcional)" aria-label="E-mail" />
            </div>
            <fieldset>
              <legend>Funções que exerce</legend>
              {ministries.flatMap((m) =>
                m.roles.map((r) => (
                  <label key={r.id} className="check">
                    <input type="checkbox" name="roleIds" value={r.id} /> {r.name} <span className="muted">({m.name})</span>
                  </label>
                )),
              )}
            </fieldset>
            <Button>Adicionar voluntário</Button>
          </form>
        </Card>
      )}

      {volunteers.map((v) => (
        <CardSection key={v.id} aria-label={v.name}>
          <h2>{v.name}</h2>
          <p className="muted">
            {v.roleIds.map((id) => roleName.get(id)).join(" · ") || "Nenhuma função"}
          </p>
          <ul>
            {v.unavailability.map((u) => (
              <li key={u.id}>
                Indisponível {formatDay(u.date)}{u.note ? ` — ${u.note}` : ""}
                {canEdit && (
                  <form action={removeUnavailability} className="inline">
                    <input type="hidden" name="id" value={u.id} />
                    <Button variant="link" size="inline">remover</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {canEdit && (
            <form action={setVolunteerPassword} className="row">
              <input type="hidden" name="volunteerId" value={v.id} />
              <Input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                placeholder={v.email ? "Senha provisória (mín. 10)" : "Cadastre um e-mail para definir senha"}
                aria-label={`Senha provisória de ${v.name}`}
                disabled={!v.email}
                required
              />
              <Button disabled={!v.email}>Definir senha provisória</Button>
            </form>
          )}
          {canEdit && (
            <form action={addUnavailability} className="row">
              <input type="hidden" name="volunteerId" value={v.id} />
              <Input name="date" type="date" aria-label={`Data indisponível de ${v.name}`} required />
              <Input name="note" placeholder="Motivo (opcional)" aria-label="Motivo" />
              <Button>Marcar indisponível</Button>
            </form>
          )}
        </CardSection>
      ))}
    </>
  );
}
