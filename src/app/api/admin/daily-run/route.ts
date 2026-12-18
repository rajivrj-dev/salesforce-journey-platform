import { withAdmin } from "@/lib/admin-api";
import { runDailyContent } from "@/lib/daily-content";

export const maxDuration = 300;

/** Admin: run the daily content job now, even if it already ran today. Returns what it added. */
export async function POST(req: Request) {
  return withAdmin(req, async () => runDailyContent({ force: true }));
}
