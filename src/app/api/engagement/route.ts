import { dailyStatus } from "@/lib/daily-store";
import { withLearner } from "@/lib/engagement-api";
import { engagementRow } from "@/lib/engagement-store";
import { leagueSummary } from "@/lib/league-store";

/** The home page's "today" strip: daily challenge status, league standing and streak freezes. */
export const GET = (req: Request) =>
  withLearner(req, async (userId) => {
    const [daily, league, row] = await Promise.all([dailyStatus(userId), leagueSummary(userId), engagementRow(userId)]);
    return { daily, league, freezes: row.freezes };
  });
