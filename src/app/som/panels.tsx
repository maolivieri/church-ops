import { SNAKE_COLUMNS, connectorColor, rearRows, snakeHex, snakeRows, type MedusaId, type SoundData } from "@/domain/sound";
import { cn } from "@/lib/utils";

/** An XLR connector seen from the front. */
function Xlr({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={cn("size-7 shrink-0", className)}>
      <circle cx="10" cy="10" r="9" fill="#111827" stroke="#94a3b8" strokeWidth="1.5" />
      <circle cx="6.2" cy="9" r="1.3" fill="#e2e8f0" />
      <circle cx="13.8" cy="9" r="1.3" fill="#e2e8f0" />
      <circle cx="10" cy="14" r="1.3" fill="#e2e8f0" />
    </svg>
  );
}

/** A connector name on the colour chosen for its snake. */
export function Connector({ data, name, className }: { data: SoundData; name: string; className?: string }) {
  const color = connectorColor(data, name);
  return (
    <span data-connector={name} className={cn("inline-block", color && "rounded px-1 text-slate-900", className)} style={color ? { background: color } : undefined}>
      {name}
    </span>
  );
}

const KIND = {
  in: { label: "entrada", className: "bg-slate-700" },
  out: { label: "saída", className: "bg-orange-900" },
  off: { label: "inativo", className: "bg-slate-900 text-slate-400" },
} as const;

/** A snake drawn like the real box: handle on top, rows of six, cable at the bottom. */
export function SnakePanel({ data, id }: { data: SoundData; id: MedusaId }) {
  const name = data.medusas[id].nome || `Medusa ${id}`;
  return (
    <section aria-label={name} className="min-w-0">
      <h2 className="mb-2">{name}</h2>
      <div className="overflow-x-auto">
        <div className="w-[640px]">
          <div aria-hidden className="mx-auto h-3 w-32 rounded-t-lg border-4 border-b-0 border-slate-800" />
          <div className="grid gap-1.5 rounded-lg bg-slate-800 p-3 text-white" style={{ background: snakeHex(data, id) ?? undefined, gridTemplateColumns: `repeat(${SNAKE_COLUMNS}, minmax(0, 1fr))` }}>
            {snakeRows(data, id).flat().map((c) => (
              <div key={c.connector} className={cn("flex min-h-24 flex-col rounded-md p-1.5 text-xs", KIND[c.kind].className)}>
                <div className="flex items-start justify-between gap-1">
                  <strong className="text-sm"><Connector data={data} name={c.connector} className={c.kind === "off" ? "opacity-60" : undefined} /></strong>
                  <Xlr className={c.kind === "off" ? "opacity-40" : undefined} />
                </div>
                {c.kind === "off" ? <span>inativo</span> : <span className="font-semibold break-words">{c.name}</span>}
                <span className="mt-auto text-slate-200">{c.kind === "off" ? "" : c.to || <span className="sr-only">{KIND[c.kind].label} livre</span>}</span>
              </div>
            ))}
          </div>
          <div aria-hidden className="mx-auto h-5 w-8 rounded-b bg-slate-500" />
        </div>
      </div>
    </section>
  );
}

/** The back of the desk: each input and the snake connector plugged in it.
 *  No channel names, on purpose. */
export function RearPanel({ data }: { data: SoundData }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label="Entradas na traseira da mesa" tabIndex={0}>
      <div className="grid w-max gap-4 rounded-lg border-4 border-slate-600 bg-slate-800 p-4 text-white">
        {rearRows(data).map((row) => (
          <ol key={row[0].input} className="m-0 flex list-none gap-1 p-0">
            {row.map((c) => (
              <li key={c.input} className="flex w-16 flex-col items-center gap-1 text-xs">
                <span>IN {c.input}</span>
                <Xlr className="size-10" />
                <strong className="flex h-7 w-14 items-center justify-center rounded bg-white text-sm text-slate-900" style={{ background: connectorColor(data, c.connector) ?? undefined }}>{c.connector}</strong>
              </li>
            ))}
          </ol>
        ))}
      </div>
    </div>
  );
}
