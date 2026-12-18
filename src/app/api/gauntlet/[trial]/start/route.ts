import { startTrial } from "@/lib/gauntlet-store";
import { gauntletHandler } from "@/lib/gauntlet-api";

/** Opens an attempt at a trial (or returns the open one): { id }. Checks rank, Pro access and cooldown. */
export async function POST(req: Request, ctx: RouteContext<"/api/gauntlet/[trial]/start">) {
  const { trial } = await ctx.params;
  return gauntletHandler(req, async (userId) => ({ id: await startTrial(userId, trial) }));
}
