import Link from "next/link";
import { getDb } from "@/db/client";
import { listEvents, shareLinkForLeader } from "@/data/repo";
import { coverage } from "@/domain/schedule";
import { formatDay } from "@/domain/dates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createEvent, rotateShareLink } from "../actions";
import { appUrl } from "../mailer";
import { Flash, type SearchParams } from "../flash";
import { pageLeader } from "../session";

export const dynamic = "force-dynamic";

const today = () => new Date().toISOString().slice(0, 10);

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const [events, leader] = await Promise.all([listEvents(await getDb(), today()), pageLeader()]);
  const token = leader ? await shareLinkForLeader(await getDb(), leader.id) : null;
  return (
    <>
      <h1>Cultos e eventos</h1>
      <Flash {...flash} />
      {leader && (
        <Card data-testid="share-link">
          <strong>Link da escala (só leitura)</strong>
          {token ? (
            <p>
              <Input
                readOnly
                aria-label="Link da escala"
                value={`${appUrl()}/escala/${token}`}
                className="w-full max-w-xl"
              />
            </p>
          ) : (
            <p className="muted">Você ainda não tem um link. Gere um para enviar no grupo.</p>
          )}
          <form action={rotateShareLink} className="flex flex-wrap items-center gap-2">
            <Button>{token ? "Gerar novo link" : "Gerar link"}</Button>
            {token && <span className="muted">O link atual deixa de funcionar.</span>}
          </form>
        </Card>
      )}
      {leader && (
        <form action={createEvent} className="row">
          <Input name="title" placeholder="Culto de domingo" aria-label="Título" required />
          <Input name="date" type="date" aria-label="Data" required />
          <Input name="time" type="time" aria-label="Horário" defaultValue="19:00" required />
          <Button>Criar evento</Button>
        </form>
      )}
      {events.length === 0 ? (
        <p className="muted">Nenhum evento a partir de hoje.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow><TableHead>Data</TableHead><TableHead>Horário</TableHead><TableHead>Evento</TableHead><TableHead>Escala</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {events.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{formatDay(e.date)}</TableCell>
                <TableCell>{e.time}</TableCell>
                <TableCell><Link href={`/events/${e.id}`}>{e.title}</Link></TableCell>
                <TableCell>
                  <span className={`badge ${coverage(e.filled, e.needed)}`}>
                    {e.filled}/{e.needed}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
