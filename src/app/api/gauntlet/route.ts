import { currentUserId } from "@/lib/auth";
import { gauntletOverview } from "@/lib/gauntlet-store";

/** The signed-in member's Gauntlet: access, and per trial their attempts, cooldown and everyone's clear rate. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to enter the Gauntlet." }, { status: 401 });
  return Response.json(await gauntletOverview(userId));
}
