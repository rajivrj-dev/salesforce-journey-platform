import { withAdmin } from "@/lib/admin-api";
import { getKind, ContentError, validateContent, type ContentKind, type ContentStatus } from "@/lib/content-kinds";
import { setEntryStatus, updateEntry } from "@/lib/content-store";

/**
 * Admin: edit an entry ({ entry: {...} }) and/or change its status ({ status: "published" | "draft" | "retired" }).
 * Entries are never deleted, so a slug is never reused.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/content/[kind]/[slug]">) {
  const { kind, slug } = await ctx.params;
  return withAdmin(req, async (_userId, body) => {
    if (!getKind(kind)) throw new ContentError("Unknown content type.", 404);
    if (body.entry && typeof body.entry === "object") {
      const input = validateContent(kind, { ...(body.entry as Record<string, unknown>), slug });
      await updateEntry(kind as ContentKind, slug, input);
    }
    if (typeof body.status === "string") await setEntryStatus(kind as ContentKind, slug, body.status as ContentStatus);
    return { ok: true };
  });
}
