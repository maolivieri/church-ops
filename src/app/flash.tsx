import { Alert } from "@/components/ui/alert";

/** Message passed back by a server action through the query string. */
export function Flash({ error, warning, info }: { error?: string; warning?: string; info?: string }) {
  if (error) return <Alert role="alert" variant="error" className="flash error">{error}</Alert>;
  if (warning) return <Alert role="status" variant="warning" className="flash warning">{warning}</Alert>;
  if (info) return <Alert role="status" className="flash">{info}</Alert>;
  return null;
}

export type SearchParams = Promise<{ error?: string; warning?: string; info?: string }>;
