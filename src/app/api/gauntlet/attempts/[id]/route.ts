import { viewGauntletAttempt } from "@/lib/gauntlet-store";
import { gauntletHandler } from "@/lib/gauntlet-api";

/** An attempt without its current stage (stages only come from begin and stage submits), or its result. */
export async function GET(req: Request, ctx: RouteContext<"/api/gauntlet/attempts/[id]">) {
  const { id } = await ctx.params;
  return gauntletHandler(req, (userId) => viewGauntletAttempt(userId, id));
}
