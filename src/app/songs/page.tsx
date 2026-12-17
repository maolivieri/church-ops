import { getDb } from "@/db/client";
import { listSongs } from "@/data/repo";
import { chartForEvent, MAX_CHART_LENGTH } from "@/domain/chart";
import { createSong, deleteSong, saveSongChart } from "../actions";
import { ChartView } from "../chart-view";
import { Flash, type SearchParams } from "../flash";
import { currentLeader } from "../session";

export const dynamic = "force-dynamic";

export default async function SongsPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const [songs, leader] = await Promise.all([listSongs(await getDb()), currentLeader()]);
  const canEdit = !!leader;
  return (
    <>
      <h1>Músicas</h1>
      <Flash {...flash} />
      {canEdit && (
        <form action={createSong} className="row">
          <input name="title" placeholder="Título" aria-label="Título da música" required />
          <input name="defaultKey" placeholder="Tom (ex.: G)" aria-label="Tom padrão" size={8} />
          <button>Cadastrar música</button>
        </form>
      )}
      {songs.length === 0 && <p className="muted">Nenhuma música cadastrada.</p>}
      <ul>
        {songs.map((s) => (
          <li key={s.id}>
            {s.title}
            {s.defaultKey && <span className="muted"> · tom {s.defaultKey}</span>}
            <span className="muted"> · {s.uses} {s.uses === 1 ? "culto" : "cultos"}</span>
            {canEdit && (
              <form action={deleteSong} className="inline">
                <input type="hidden" name="songId" value={s.id} />
                <button className="link" aria-label={`Excluir ${s.title}`}>excluir</button>
              </form>
            )}
            <ChartView chart={chartForEvent(s.chart, s.defaultKey, s.defaultKey)} title={s.title} />
            {canEdit && (
              <details>
                <summary>{s.chart ? "Editar cifra" : "Adicionar cifra"}</summary>
                <form action={saveSongChart}>
                  <input type="hidden" name="songId" value={s.id} />
                  <textarea
                    name="chart"
                    className="chart-input"
                    rows={10}
                    maxLength={MAX_CHART_LENGTH}
                    defaultValue={s.chart ?? ""}
                    aria-label={`Cifra de ${s.title}`}
                    placeholder={"Acordes em linha própria, acima da letra, no tom padrão da música."}
                  />
                  <button aria-label={`Salvar cifra de ${s.title}`}>Salvar cifra</button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
