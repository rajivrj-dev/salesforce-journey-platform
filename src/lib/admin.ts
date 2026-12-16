import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/**
 * Admins are listed by email in ADMIN_EMAILS (comma separated), so no one can promote themselves.
 * Sign-up doesn't verify email yet: list only addresses that already have an account here,
 * or someone else could register an unclaimed admin address first.
 */
const adminEmails = () =>
  new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );

export async function isAdmin(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const emails = adminEmails();
  if (!emails.size) return false;
  const [u] = await getDb()
    .select({ email: schema.user.email })
    .from(schema.user)
    .where(eq(schema.user.id, userId));
  return Boolean(u && emails.has(u.email.toLowerCase()));
}
