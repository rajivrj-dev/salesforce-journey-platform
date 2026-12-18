import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A short-lived signed note that this member has Pro, so the page gate doesn't query the database
 * on every Pro page. Only "yes" is cached: a new subscriber is never held back by a stale "no".
 * Bound to the user id and signed with BETTER_AUTH_SECRET, so it can't be forged or shared.
 */
export const PRO_COOKIE = "sfj-pro";
export const PRO_COOKIE_SECONDS = 5 * 60;

const sign = (value: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(`pro:${value}`).digest("base64url");

export function proCookieValue(userId: string, now = Date.now()) {
  const value = `${userId}.${now + PRO_COOKIE_SECONDS * 1000}`;
  return `${value}.${sign(value)}`;
}

export function proCookieValid(cookie: string | undefined, userId: string, now = Date.now()) {
  if (!cookie || !process.env.BETTER_AUTH_SECRET) return false;
  const i = cookie.lastIndexOf(".");
  const value = cookie.slice(0, i);
  const sig = Buffer.from(cookie.slice(i + 1));
  const expected = Buffer.from(sign(value));
  if (i < 0 || sig.length !== expected.length || !timingSafeEqual(sig, expected)) return false;
  const j = value.lastIndexOf(".");
  return value.slice(0, j) === userId && Number(value.slice(j + 1)) > now;
}
