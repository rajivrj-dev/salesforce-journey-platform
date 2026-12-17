import { timingSafeEqual } from "node:crypto";
import { isDbConfigured } from "@/db";
import { sendStreakReminders } from "@/lib/reminders";

/**
 * Sends streak-at-risk reminders. Vercel Cron calls this with "Authorization: Bearer $CRON_SECRET"
 * (see vercel.json). Without CRON_SECRET set, it refuses every call.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || !isDbConfigured() || got.length !== want.length || !timingSafeEqual(got, want))
    return new Response("Not found", { status: 404 });
  const result = await sendStreakReminders();
  return Response.json(result);
}
