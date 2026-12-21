import { currentLeader } from "../../../session";
import { soundPdfResponse } from "../../pdf-response";

export const dynamic = "force-dynamic";

/** PDFs for a signed-in leader; `?v=` picks an older version. Anyone else is
 *  sent to sign in (visitors use the secret link instead, R20). */
export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!(await currentLeader())) {
    return Response.redirect(new URL("/entrar", request.url), 303);
  }
  const { kind } = await params;
  return soundPdfResponse(kind, new URL(request.url).searchParams.get("v"), true);
}
