import { withAdmin } from "@/lib/admin-api";
import { ContentError, validateContent, type ContentKind } from "@/lib/content-kinds";
import { createEntry } from "@/lib/content-store";

/** Admin: add a library entry by hand. Body: { kind, slug?, title, summary, meta, body, publish? }. Returns { slug }. */
export async function POST(req: Request) {
  return withAdmin(req, async (userId, body) => {
    const kind = String(body.kind ?? "") as ContentKind;
    const input = validateContent(kind, body);
    if (body.publish !== undefined && typeof body.publish !== "boolean") throw new ContentError("publish must be true or false.");
    const slug = await createEntry(kind, input, { userId, source: "admin", status: body.publish ? "published" : "draft" });
    return { slug };
  });
}
