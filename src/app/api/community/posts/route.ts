import { withMember } from "@/lib/community-api";
import { createPost, similarQuestions } from "@/lib/community-store";

/** Questions similar to a draft title (?q=), for the "might already answer it" hint while asking. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  return withMember(req, async () => {
    return { items: q.length < 4 ? [] : await similarQuestions(q.slice(0, 200)) };
  });
}

/** Ask a question, or (admins) set a challenge: { kind, title, body, tags, difficulty }. */
export async function POST(req: Request) {
  return withMember(req, async (userId, body) => ({ id: await createPost(userId, body) }));
}
