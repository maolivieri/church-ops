import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { chartForEvent } from "@/domain/chart";
import { ChartView } from "../../chart-view";
import { eventRepertoire, eventSchedule, listSongs } from "@/data/repo";
import { coverage, ISSUE_LABEL } from "@/domain/schedule";
import { formatDay } from "@/domain/dates";
import {
  addSongToEvent,
  assign,
  deleteEvent,
  moveSong,
  removeSongFromEvent,
  setSongKey,
  unassign,
} from "../../actions";
import { Flash, type SearchParams } from "../../flash";
import { currentLeader } from "../../session";

export const dynamic = "force-dynamic";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const [{ id }, flash] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const [schedule, leader, repertoire, catalogue] = await Promise.all([
    eventSchedule(db, Number(id)),
    currentLeader(),
    eventRepertoire(db, Number(id)),
    listSongs(db),
  ]);
  const canEdit = !!leader;
  if (!schedule) notFound();
  const available = catalogue.filter((s) => !repertoire.some((r) => r.songId === s.id));
  const { event, ministries } = schedule;

  return (
    <>
      <p><Link href="/events">← Eventos</Link></p>
      <h1>{event.title}</h1>
      <p className="muted">{formatDay(event.date)} · {event.time}</p>
      <Flash {...flash} />
      {ministries.length === 0 && (
        <p>Cadastre um ministério e suas funções em <Link href="/ministries">Ministérios</Link>.</p>
      )}
      <section aria-label="Repertório">
        <h2>Repertório</h2>
        {repertoire.length === 0 && <p className="muted">Nenhuma música no repertório.</p>}
        <ol>
          {repertoire.map((s) => (
            <li key={s.id}>
              {s.title}
              {s.key && <span className="muted"> · tom {s.key}</span>}
              {canEdit && (
                <>
                  <form action={moveSong} className="inline">
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="itemId" value={s.id} />
                    <input type="hidden" name="direction" value="up" />
                    <button className="link" aria-label={`Subir ${s.title}`}>subir</button>
                  </form>
                  <form action={moveSong} className="inline">
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="itemId" value={s.id} />
                    <input type="hidden" name="direction" value="down" />
                    <button className="link" aria-label={`Descer ${s.title}`}>descer</button>
                  </form>
                  <form action={setSongKey} className="inline">
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="itemId" value={s.id} />
                    <input name="key" defaultValue={s.key ?? ""} size={4} aria-label={`Tom de ${s.title}`} />
                    <button className="link" aria-label={`Salvar tom de ${s.title}`}>salvar tom</button>
                  </form>
                  <form action={removeSongFromEvent} className="inline">
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="itemId" value={s.id} />
                    <button className="link" aria-label={`Remover ${s.title} do repertório`}>remover</button>
                  </form>
                </>
              )}
              <ChartView chart={chartForEvent(s.chart, s.defaultKey, s.key)} title={s.title} />
            </li>
          ))}
        </ol>
        {canEdit &&
          (available.length > 0 ? (
            <form action={addSongToEvent} className="row">
              <input type="hidden" name="eventId" value={event.id} />
              <select name="songId" aria-label="Música para o repertório" required>
                {available.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
              <input name="key" placeholder="Tom (padrão da música)" aria-label="Tom neste culto" size={10} />
              <button>Adicionar ao repertório</button>
            </form>
          ) : (
            <p className="muted">Cadastre músicas em <Link href="/songs">Músicas</Link>.</p>
          ))}
      </section>
      {ministries.map((m) => (
        <section key={m.id} aria-label={m.name}>
          <h2>{m.name}</h2>
          {m.slots.map(({ role, assigned, candidates }) => (
            <div key={role.id} className="slot" data-testid={`slot-${role.name}`}>
              <h3>
                {role.name}{" "}
                <span className={`badge ${coverage(assigned.length, role.needed)}`}>
                  {assigned.length}/{role.needed}
                </span>
              </h3>
              <ul>
                {assigned.map((a) => (
                  <li key={a.assignmentId}>
                    {a.name}
                    {a.issues.map((i) => (
                      <span key={i.code} className="tag warning">{ISSUE_LABEL[i.code]}</span>
                    ))}
                    {canEdit && (
                      <form action={unassign} className="inline">
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="assignmentId" value={a.assignmentId} />
                        <button className="link" aria-label={`Remover ${a.name}`}>remover</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {!canEdit ? null : candidates.length > 0 ? (
                <form action={assign} className="row">
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="roleId" value={role.id} />
                  <select name="volunteerId" aria-label={`Voluntário para ${role.name}`} required>
                    {candidates.map((c) => (
                      <option key={c.volunteer.id} value={c.volunteer.id}>
                        {c.volunteer.name} · {c.monthLoad}× no mês
                        {c.issues.map((i) => ` · ${ISSUE_LABEL[i.code]}`).join("")}
                      </option>
                    ))}
                  </select>
                  <button>Escalar</button>
                </form>
              ) : (
                <p className="muted">Ninguém disponível para esta função.</p>
              )}
            </div>
          ))}
        </section>
      ))}
      {canEdit && (
        <form action={deleteEvent} className="danger-zone">
          <input type="hidden" name="eventId" value={event.id} />
          <button className="danger">Excluir evento</button>
        </form>
      )}
    </>
  );
}
