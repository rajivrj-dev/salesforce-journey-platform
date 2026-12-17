import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { getAuth, isAuthConfigured } from "@/lib/auth";

/** Pages anyone can open. Everything else needs a signed-in learner. */
const PUBLIC = new Set(["/", "/login", "/reminders"]);

function toLanding(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const url = new URL("/", request.url);
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

/**
 * Sends signed-out visitors to the landing page, remembering where they were going.
 * The session is verified, not just present: a made-up cookie no longer opens member pages.
 * Most checks read the signed session cookie cache (no database); when that has expired,
 * Better Auth checks the database once and the refreshed cookie is passed on to the browser.
 * When sign-in isn't configured (local dev without a database) nothing is gated.
 */
export async function proxy(request: NextRequest) {
  if (!isAuthConfigured()) return NextResponse.next();
  if (PUBLIC.has(request.nextUrl.pathname)) return NextResponse.next();
  // Fast path: no session cookie at all.
  if (!getSessionCookie(request)) return toLanding(request);

  let result;
  try {
    result = await getAuth().api.getSession({ headers: request.headers, returnHeaders: true });
  } catch (e) {
    // The database is briefly unreachable: let the page load (it shows its own retry screen if
    // it needs data) rather than failing every page here. APIs still verify on every call.
    console.error("[proxy] session check failed", e);
    return NextResponse.next();
  }
  if (!result.response) return toLanding(request);
  const res = NextResponse.next();
  for (const cookie of result.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}

export const config = {
  // Skip API routes, Next.js internals and files with an extension (images, icons, robots.txt).
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
