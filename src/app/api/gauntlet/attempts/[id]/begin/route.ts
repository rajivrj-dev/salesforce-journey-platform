import { beginGauntlet } from "@/lib/gauntlet-store";
import { gauntletHandler } from "@/lib/gauntlet-api";

/** Starts or resumes the proctored session: { detail }. Returns the current stage. Resuming is a strike. */
export async function POST(req: Request, ctx: RouteContext<"/api/gauntlet/attempts/[id]/begin">) {
  const { id } = await ctx.params;
  return gauntletHandler(req, (userId, body) => beginGauntlet(userId, id, body.detail));
}
