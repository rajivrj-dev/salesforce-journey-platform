import { withAdmin } from "@/lib/admin-api";
import { setAutoPublish, type AutoPublish } from "@/lib/content-store";

/** Admin: choose what the daily job publishes on its own. Body: { autoPublish: "review" | "practice" | "all" }. */
export async function PUT(req: Request) {
  return withAdmin(req, async (_userId, body) => {
    await setAutoPublish(String(body.autoPublish ?? "") as AutoPublish);
    return { ok: true };
  });
}
