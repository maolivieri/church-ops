import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { myAssignments, volunteerIdByEmail } from "@/data/repo";
import { formatDay } from "@/domain/dates";
import { Flash, type SearchParams } from "../flash";
import { requirePerson } from "../session";

export const dynamic = "force-dynamic";

const today = () => new Date().toISOString().slice(0, 10);

/** A volunteer's own upcoming services, read-only (R21). A leader who is also a
 *  volunteer (same e-mail) sees theirs here too. */
export default async function MySchedulePage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const person = await requirePerson();
  if (person.role === "volunteer" && person.mustChangePassword) redirect("/trocar-senha");
  const db = await getDb();
  const volunteerId = person.role === "volunteer" ? person.id : await volunteerIdByEmail(db, person.email);
  const mine = volunteerId === null ? [] : await myAssignments(db, volunteerId, today());
  return (
    <>
      <h1>Minhas escalas</h1>
      <Flash {...flash} />
      {mine.length === 0 ? (
        <p className="muted">Você não está escalado(a) em nenhum culto a partir de hoje.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Data</th><th>Horário</th><th>Culto</th><th>Ministério</th><th>Função</th></tr>
          </thead>
          <tbody>
            {mine.map((a, i) => (
              <tr key={i}>
                <td>{formatDay(a.date)}</td>
                <td>{a.time}</td>
                <td>{a.title}</td>
                <td>{a.ministry}</td>
                <td>{a.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
