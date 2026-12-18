import "server-only";
import { isAdmin } from "@/lib/admin";
import { hasPro } from "@/lib/billing-store";
import { listCompletions } from "@/lib/progress-store";
import { rankFor, ranks, totalXp } from "@/lib/gamification";
import { GAUNTLET_MIN_RANK } from "@/lib/gauntlet-rules";

export type GauntletAccess = {
  allowed: boolean;
  /** Why not, in plain words, when not allowed. */
  reason: string | null;
  rank: string;
  requiredRank: string;
  admin: boolean;
  /** True when Pro is the only thing missing or one of them. */
  needsPro: boolean;
};

/**
 * The single entry check for the Gauntlet: every start goes through here.
 * Admins (ADMIN_EMAILS) skip the rank requirement so they can try trials; they are still proctored.
 *
 * The Gauntlet is Pro: hasPro passes for everyone while billing is off, and for admins always.
 */
export async function gauntletAccess(userId: string): Promise<GauntletAccess> {
  const admin = await isAdmin(userId);
  const { done } = await listCompletions(userId);
  const set = new Set(done);
  const { rank, rankIndex } = rankFor(totalXp(set), set);
  const requiredRank = ranks[GAUNTLET_MIN_RANK].name;
  const enough = admin || rankIndex >= GAUNTLET_MIN_RANK;
  const pro = admin || (await hasPro(userId));
  return {
    allowed: enough && pro,
    reason: !pro ? "The Gauntlet is part of Pro." : enough ? null : `The Gauntlet opens at ${requiredRank} rank. You are ${rank.name}.`,
    rank: rank.name,
    requiredRank,
    admin,
    needsPro: !pro,
  };
}
