import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { getAuth, isAuthConfigured } from "@/lib/auth";
import { isProPath } from "@/lib/billing-rules";
import { hasPro } from "@/lib/billing-store";
import { PRO_COOKIE, PRO_COOKIE_SECONDS, proCookieValid, proCookieValue } from "@/lib/pro-cookie";
import { isBillingEnabled } from "@/lib/razorpay";

/** Pages anyone can open. Everything else needs a signed-in learner. */
const PUBLIC = new Set(["/", "/login", "/reminders", "/pro", "/terms", "/privacy", "/refunds", "/contact"]);
/** Public pages under these prefixes: certificate verify links are shared with employers. */
const PUBLIC_PREFIXES = ["/certificates/"];

const isPublic = (path: string) => PUBLIC.has(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p));

/** Members without Pro land on the upgrade page, which says what they tried to open. */
function toUpgrade(request: NextRequest) {
  const url = new URL("/pro", request.url);
  url.searchParams.set("locked", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

function toLanding(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const url = new URL("/", request.url);
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

/** The two prerendered versions of "/": the landing page and the learner's home. */
const HOME_VERSIONS = new Set(["/welcome", "/home"]);

/**
 * The pages behind "/" are static, but which one a visitor gets depends on their cookie, so "/" itself
 * must never sit in a shared cache (Vercel caches by the rewritten path, a plain CDN would not).
 */
function rewriteTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  const res = NextResponse.rewrite(url);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

/**
 * "/" serves one of two prerendered pages, chosen here, so its headline is in the very first HTML
 * instead of waiting behind a loader for a per-request session check (that wait was the slow Largest
 * Contentful Paint on phones). The URL stays "/". If the session check fails, "/" renders on demand
 * (app/page.tsx), which works out the same thing itself.
 */
async function home(request: NextRequest) {
  if (!getSessionCookie(request)) return rewriteTo(request, "/welcome");
  let result;
  try {
    result = await getAuth().api.getSession({ headers: request.headers, returnHeaders: true });
  } catch (e) {
    console.error("[proxy] session check failed", e);
    return NextResponse.next();
  }
  const res = rewriteTo(request, result.response ? "/home" : "/welcome");
  for (const cookie of result.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}

/**
 * Sends signed-out visitors to the landing page, remembering where they were going.
 * The session is verified, not just present: a made-up cookie no longer opens member pages.
 * Most checks read the signed session cookie cache (no database); when that has expired,
 * Better Auth checks the database once and the refreshed cookie is passed on to the browser.
 * Pro content pages also need Pro once Razorpay is set up (see src/lib/billing-rules.ts).
 * When sign-in isn't configured (local dev without a database) nothing is gated.
 */
export async function proxy(request: NextRequest) {
  if (!isAuthConfigured()) return NextResponse.next();
  if (request.nextUrl.pathname === "/") return home(request);
  // Internal names for the two prerendered versions of "/".
  // Only page loads redirect: the router may still fetch their data by these names (it learns them from the rewrite).
  // Anything else goes through the usual gate below: /welcome is public, /home needs a session.
  if (HOME_VERSIONS.has(request.nextUrl.pathname) && request.headers.get("sec-fetch-dest") === "document") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (isPublic(request.nextUrl.pathname) || request.nextUrl.pathname === "/welcome") return NextResponse.next();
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

  // Pro pages: checked here so the pages themselves stay prerendered. APIs check again on their own.
  let proCookie: string | undefined;
  const userId = result.response.user.id;
  if (isBillingEnabled() && isProPath(request.nextUrl.pathname) && !proCookieValid(request.cookies.get(PRO_COOKIE)?.value, userId)) {
    try {
      if (!(await hasPro(userId))) return toUpgrade(request);
      proCookie = proCookieValue(userId);
    } catch (e) {
      // Database hiccup: don't lock a paying member out of a page (and cache nothing).
      console.error("[proxy] plan check failed", e);
    }
  }

  const res = NextResponse.next();
  if (proCookie) res.cookies.set(PRO_COOKIE, proCookie, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: PRO_COOKIE_SECONDS });
  for (const cookie of result.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}

export const config = {
  // Skip API routes, Next.js internals and files with an extension (images, icons, robots.txt).
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
