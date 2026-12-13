/** Message passed back by a server action through the query string. */
export function Flash({ error, warning, info }: { error?: string; warning?: string; info?: string }) {
  if (error) return <p role="alert" className="flash error">{error}</p>;
  if (warning) return <p role="status" className="flash warning">{warning}</p>;
  if (info) return <p role="status" className="flash">{info}</p>;
  return null;
}

export type SearchParams = Promise<{ error?: string; warning?: string; info?: string }>;
