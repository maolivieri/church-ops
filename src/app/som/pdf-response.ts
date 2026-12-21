import { getDb } from "@/db/client";
import { getSoundVersion } from "@/data/repo";
import { configFromFields, defaultSound, formatVersionDate } from "@/domain/sound";
import { isPdfKind, renderSoundPdf } from "./pdf";

/** Build the PDF response for a kind and an optional `?v=` version id.
 *  `cfg.*` in the query prints with sizes that were typed but not saved.
 *  A PDF of an older version carries "Versão de dd/mm/aaaa" in its footer. */
export async function soundPdfResponse(kind: string, query: URLSearchParams, allowOldVersions: boolean): Promise<Response> {
  if (!isPdfKind(kind)) return new Response("Not found", { status: 404 });
  const versionParam = query.get("v");
  const db = await getDb();
  const latest = await getSoundVersion(db);
  let chosen = latest;
  if (allowOldVersions && versionParam !== null) {
    const id = Number(versionParam);
    chosen = Number.isInteger(id) && id > 0 ? await getSoundVersion(db, id) : null;
    if (!chosen) return new Response("Not found", { status: 404 });
  }
  const data = chosen?.data ?? defaultSound();
  const sizes = configFromFields((n) => query.get(n), data.cfg);
  if (!sizes.ok) return new Response(sizes.errors.join(" "), { status: 400 });
  const isOld = chosen !== null && latest !== null && chosen.id !== latest.id;
  const { filename, bytes } = renderSoundPdf(kind, { ...data, cfg: sizes.cfg }, isOld && chosen ? formatVersionDate(chosen.createdAt) : undefined);
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
