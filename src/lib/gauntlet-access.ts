import "server-only";
import { isAdmin } from "@/lib/admin";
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
};

/**
 * The single entry check for the Gauntlet: every start goes through here.
 * Admins (ADMIN_EMAILS) skip the rank requirement so they can try trials; they are still proctored.
 *
 * Pro membership: when billing ships, add `if (!(await hasPro(userId))) return { ...denied, reason: "The Gauntlet is part of Pro." }`
 * here (hasPro in src/lib/billing-store.ts, which passes while billing is off).
 */
export async function gauntletAccess(userId: string): Promise<GauntletAccess> {
  const admin = await isAdmin(userId);
  const { done } = await listCompletions(userId);
  const set = new Set(done);
  const { rank, rankIndex } = rankFor(totalXp(set), set);
  const requiredRank = ranks[GAUNTLET_MIN_RANK].name;
  const enough = rankIndex >= GAUNTLET_MIN_RANK;
  return {
    allowed: admin || enough,
    reason: admin || enough ? null : `The Gauntlet opens at ${requiredRank} rank. You are ${rank.name}.`,
    rank: rank.name,
    requiredRank,
    admin,
  };
}
