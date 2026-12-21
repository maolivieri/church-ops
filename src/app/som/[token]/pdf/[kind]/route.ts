import { getDb } from "@/db/client";
import { shareLinkValid } from "@/data/repo";
import { soundPdfResponse } from "../../../pdf-response";

export const dynamic = "force-dynamic";

/** PDFs of the current version for a visitor with a leader's secret link (R20).
 *  An unknown or renewed token is a 404; old versions are not offered. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string; kind: string }> }) {
  const { token, kind } = await params;
  if (!(await shareLinkValid(await getDb(), token))) return new Response("Not found", { status: 404 });
  return soundPdfResponse(kind, new URLSearchParams(), false);
}
