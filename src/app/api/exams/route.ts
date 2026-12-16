import { currentUserId } from "@/lib/auth";
import { examStatuses } from "@/lib/exam-store";

/** The signed-in learner's exam status for every level: attempts, best score, cooldowns. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  return Response.json({ exams: await examStatuses(userId) });
}
