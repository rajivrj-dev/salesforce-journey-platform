import { withAdmin } from "@/lib/admin-api";
import { mdxProblem } from "@/lib/mdx-content";

/** Admin: check an MDX body before saving. Body: { body }. Returns { problem } (null when it's fine). */
export async function POST(req: Request) {
  return withAdmin(req, async (_userId, body) => {
    const source = typeof body.body === "string" ? body.body.slice(0, 40_000) : "";
    return { problem: source.trim() ? await mdxProblem(source) : "The body is empty." };
  });
}
