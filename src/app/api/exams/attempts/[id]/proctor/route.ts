import { currentUserId } from "@/lib/auth";
import { ExamError, proctorEvents } from "@/lib/exam-store";

/** What the exam page noticed: { events: { type, detail? }[] }. Returns the proctor state; ended = attempt is over. */
export async function POST(req: Request, ctx: RouteContext<"/api/exams/attempts/[id]/proctor">) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ message: "Sign in to take exams." }, { status: 401 });
  // A cross-site form can't send JSON without a CORS preflight.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ message: "Send JSON." }, { status: 415 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { events?: unknown };
  const events = Array.isArray(body.events) ? body.events : [];
  try {
    return Response.json(await proctorEvents(userId, id, events));
  } catch (e) {
    if (e instanceof ExamError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
