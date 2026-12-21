import { NextResponse, type NextRequest } from "next/server";

/** Runs only for the public schedule (R12) and the sound area's secret link
 *  and PDFs (R20). It tells the root layout to leave
 *  out the leader header (e-mail, edit links) and keeps the secret token from
 *  leaking through the Referer header or search engines. */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-public-page", "1");
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store");
  return response;
}

// `/som` itself (the leader's editor) is not matched: it keeps its header.
export const config = { matcher: ["/escala/:path*", "/som/:path+"] };
