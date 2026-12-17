import { currentUserId } from "@/lib/auth";
import { applyFreezes, saveTimeZone } from "@/lib/engagement-store";
import { addCompletions, globalPosition, listCompletions, removeCompletion } from "@/lib/progress-store";

const unauthorized = () => Response.json({ message: "Sign in to save progress." }, { status: 401 });

/** The browser sends its IANA time zone (never a timestamp), so streak days are the learner's own. */
async function snapshot(userId: string, req: Request) {
  await saveTimeZone(userId, req.headers.get("x-time-zone"));
  const [{ done, times, dates }, standing] = await Promise.all([listCompletions(userId), globalPosition(userId)]);
  const { frozen, freezes } = await applyFreezes(userId, dates);
  return Response.json({ done, times, frozen, freezes, ...standing });
}

/** The signed-in learner's completed activities (with when, for streaks), streak freezes and global position. */
export async function GET(req: Request) {
  const userId = await currentUserId();
  return userId ? snapshot(userId, req) : unauthorized();
}

/** Mark activities done: { ids: ["module:crm-basics", ...] }. Also used to merge guest progress at sign-in. */
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string") : [];
  await addCompletions(userId, ids);
  return snapshot(userId, req);
}

/** Undo a completion: { id: "module:crm-basics" }. */
export async function DELETE(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  if (typeof body.id === "string") await removeCompletion(userId, body.id);
  return snapshot(userId, req);
}
