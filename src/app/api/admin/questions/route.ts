import { withAdmin } from "@/lib/admin-api";
import { createDrafts, validateQuestion } from "@/lib/question-store";

/** Admin: add a question by hand. It starts as a draft. Body: { bank, ...question }. Returns { id }. */
export async function POST(req: Request) {
  return withAdmin(req, async (userId, body) => {
    const [id] = await createDrafts(String(body.bank ?? ""), [validateQuestion(body)], { userId, source: "admin" });
    return { id };
  });
}
