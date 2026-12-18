import "server-only";
import { connection } from "next/server";
import { isDbConfigured } from "@/db";
import { isAdmin } from "@/lib/admin";
import { currentUserId } from "@/lib/auth";
import { ExamError } from "@/lib/exam-store";
import { QuestionError } from "@/lib/question-store";
import { GauntletError } from "@/lib/gauntlet-store";
import { ContentError } from "@/lib/content-kinds";

/**
 * Runs an admin API handler: 404 for anyone not listed in ADMIN_EMAILS (so the route
 * doesn't advertise itself), same-origin JSON only, and QuestionError/ExamError/GauntletError/ContentError refusals as { message }.
 */
export async function withAdmin(req: Request, fn: (userId: string, body: Record<string, unknown>) => Promise<unknown>) {
  await connection(); // per request, never prerendered at build time
  const userId = isDbConfigured() ? await currentUserId() : null;
  if (!userId || !(await isAdmin(userId))) return Response.json({ message: "Not found." }, { status: 404 });
  // A cross-site form post can't send this content type without a CORS preflight.
  if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ message: "Send JSON." }, { status: 415 });
  const body = req.method === "GET" ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>);
  try {
    return Response.json((await fn(userId, body && typeof body === "object" ? body : {})) ?? { ok: true });
  } catch (e) {
    if (e instanceof QuestionError || e instanceof ExamError || e instanceof GauntletError || e instanceof ContentError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
