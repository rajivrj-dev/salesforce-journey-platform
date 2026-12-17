import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/** Pages anyone can open. Everything else needs a signed-in learner. */
const PUBLIC = new Set(["/", "/login", "/reminders"]);

/**
 * Sends signed-out visitors to the landing page, remembering where they were going.
 * This is the fast cookie check; API routes verify the session fully on every call.
 * When sign-in isn't configured (local dev without a database) nothing is gated.
 */
export function proxy(request: NextRequest) {
  if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.has(pathname) || getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/", request.url);
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Skip API routes, Next.js internals and files with an extension (images, icons, robots.txt).
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
