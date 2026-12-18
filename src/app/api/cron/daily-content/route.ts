import { timingSafeEqual } from "node:crypto";
import { isDbConfigured } from "@/db";
import { runDailyContent } from "@/lib/daily-content";

/** Several Claude calls run in parallel; each is capped below this. */
export const maxDuration = 300;

/**
 * Adds the day's new questions, incident, error entry (and on Mondays release changes).
 * Vercel Cron calls this with "Authorization: Bearer $CRON_SECRET" (see vercel.json).
 * Without CRON_SECRET set, it refuses every call. Runs at most once per UTC day.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || !isDbConfigured() || got.length !== want.length || !timingSafeEqual(got, want))
    return new Response("Not found", { status: 404 });
  return Response.json(await runDailyContent());
}
