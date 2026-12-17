import { isDbConfigured } from "@/db";
import { withoutSession } from "@/lib/engagement-api";
import { ReminderError, unsubscribeByToken } from "@/lib/reminders";

/**
 * Turns email reminders off from a signed link: JSON { token } from the /reminders page, or the
 * one-click List-Unsubscribe POST mail apps send (RFC 8058), with the token in ?unsubscribe=.
 */
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("unsubscribe");
  if (token !== null) {
    if (!isDbConfigured()) return new Response(null, { status: 404 });
    try {
      await unsubscribeByToken(token);
      return new Response(null, { status: 200 });
    } catch (e) {
      if (e instanceof ReminderError) return new Response(null, { status: e.status });
      throw e;
    }
  }
  return withoutSession(req, (body) => unsubscribeByToken(body.token));
}
