import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { myAssignments, volunteerIdByEmail } from "@/data/repo";
import { formatDay } from "@/domain/dates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
        <Table>
          <TableHeader>
            <TableRow><TableHead>Data</TableHead><TableHead>Horário</TableHead><TableHead>Culto</TableHead><TableHead>Ministério</TableHead><TableHead>Função</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {mine.map((a, i) => (
              <TableRow key={i}>
                <TableCell>{formatDay(a.date)}</TableCell>
                <TableCell>{a.time}</TableCell>
                <TableCell>{a.title}</TableCell>
                <TableCell>{a.ministry}</TableCell>
                <TableCell>{a.role}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
