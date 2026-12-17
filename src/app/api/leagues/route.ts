import { withLearner } from "@/lib/engagement-api";
import { leagueView } from "@/lib/league-store";

/** This week's league table for the learner's group. */
export const GET = (req: Request) => withLearner(req, (userId) => leagueView(userId));
