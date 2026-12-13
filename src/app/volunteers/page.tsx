import { getDb } from "@/db/client";
import { listMinistries, volunteerFacts } from "@/data/repo";
import { formatDay } from "@/domain/dates";
import { addUnavailability, createVolunteer, removeUnavailability } from "../actions";
import { Flash, type SearchParams } from "../flash";
import { currentLeader } from "../session";

export const dynamic = "force-dynamic";

export default async function VolunteersPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const db = await getDb();
  const [ministries, volunteers, leader] = await Promise.all([listMinistries(db), volunteerFacts(db), currentLeader()]);
  const canEdit = !!leader;
  const roleName = new Map(ministries.flatMap((m) => m.roles.map((r) => [r.id, `${r.name} (${m.name})`])));

  return (
    <>
      <h1>Voluntários</h1>
      <Flash {...flash} />
      {canEdit && (
        <form action={createVolunteer} className="card">
          <div className="row">
            <input name="name" placeholder="Nome" aria-label="Nome" required />
            <input name="email" type="email" placeholder="E-mail (opcional)" aria-label="E-mail" />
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
          <button>Adicionar voluntário</button>
        </form>
      )}

      {volunteers.map((v) => (
        <section key={v.id} className="card" aria-label={v.name}>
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
                    <button className="link">remover</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {canEdit && (
            <form action={addUnavailability} className="row">
              <input type="hidden" name="volunteerId" value={v.id} />
              <input name="date" type="date" aria-label={`Data indisponível de ${v.name}`} required />
              <input name="note" placeholder="Motivo (opcional)" aria-label="Motivo" />
              <button>Marcar indisponível</button>
            </form>
          )}
        </section>
      ))}
    </>
  );
}
