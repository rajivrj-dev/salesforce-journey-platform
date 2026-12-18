import { browserCatalog } from "@/lib/catalog";

/**
 * The course catalog for the browser (XP checks, badges, the guided path). Public: it lists only what
 * the site's index pages already show. Cached and tagged with the content, like the pages.
 */
export async function GET() {
  try {
    return Response.json(await browserCatalog());
  } catch (e) {
    // The browser retries; it never checks progress against a stand-in catalog.
    console.error("[catalog] api read failed", e);
    return Response.json({ message: "The catalog is unavailable. Try again shortly." }, { status: 503 });
  }
}
