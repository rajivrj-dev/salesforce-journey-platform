import { submitStage } from "@/lib/gauntlet-store";
import { gauntletHandler } from "@/lib/gauntlet-api";

/** Submits the current stage: { stageId, answers: { [itemId]: shownIndexes[] } }. Returns the next stage or the result. */
export async function POST(req: Request, ctx: RouteContext<"/api/gauntlet/attempts/[id]/stage">) {
  const { id } = await ctx.params;
  return gauntletHandler(req, (userId, body) => submitStage(userId, id, body.stageId, body.answers));
}
