import { dailyView, submitDaily } from "@/lib/daily-store";
import { withLearner } from "@/lib/engagement-api";

/** Today's challenge (questions without answers until submitted, then the graded review). */
export const GET = (req: Request) => withLearner(req, (userId) => dailyView(userId));

/** Submit today's answers: { day: "YYYY-MM-DD", answers: (number | null)[] }. The first submit is final. */
export const POST = (req: Request) => withLearner(req, (userId, body) => submitDaily(userId, body));
