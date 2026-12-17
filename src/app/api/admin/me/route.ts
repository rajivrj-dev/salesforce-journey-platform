import { withAdmin } from "@/lib/admin-api";

/** 200 for admins, 404 for everyone else. The account menu uses it to show admin links. */
export async function GET(req: Request) {
  return withAdmin(req, async () => ({ admin: true }));
}
