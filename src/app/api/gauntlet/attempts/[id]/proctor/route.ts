import { gauntletProctorEvents } from "@/lib/gauntlet-store";
import { gauntletHandler } from "@/lib/gauntlet-api";

/** What the trial page noticed: { events: { type, detail? }[] }. Returns the proctor state; ended = attempt is over. */
export async function POST(req: Request, ctx: RouteContext<"/api/gauntlet/attempts/[id]/proctor">) {
  const { id } = await ctx.params;
  return gauntletHandler(req, (userId, body) => gauntletProctorEvents(userId, id, Array.isArray(body.events) ? body.events : []));
}
