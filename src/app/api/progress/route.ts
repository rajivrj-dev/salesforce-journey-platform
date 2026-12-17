import { currentUserId } from "@/lib/auth";
import { addCompletions, globalPosition, listCompletions, removeCompletion } from "@/lib/progress-store";

const unauthorized = () => Response.json({ message: "Sign in to save progress." }, { status: 401 });

async function snapshot(userId: string) {
  const [{ done, activity }, standing] = await Promise.all([listCompletions(userId), globalPosition(userId)]);
  return Response.json({ done, activity, ...standing });
}

/** The signed-in learner's completed activities (with when, for streaks) and global position. */
export async function GET() {
  const userId = await currentUserId();
  return userId ? snapshot(userId) : unauthorized();
}

/** Mark activities done: { ids: ["module:crm-basics", ...] }. Also used to merge guest progress at sign-in. */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  await addCompletions(userId, ids);
  return snapshot(userId);
}

/** Undo a completion: { id: "module:crm-basics" }. */
export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  if (typeof body.id === "string") await removeCompletion(userId, body.id);
  return snapshot(userId);
}
