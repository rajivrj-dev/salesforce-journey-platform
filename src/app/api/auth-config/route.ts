import { connection } from "next/server";
import { isAuthConfigured, socialProviders } from "@/lib/auth";

/** Tells the client whether sign-in works here and which social buttons to show. */
export async function GET() {
  // Read env at request time, not build time, so turning sign-in on doesn't need a rebuild.
  await connection();
  return Response.json({ enabled: isAuthConfigured(), providers: isAuthConfigured() ? socialProviders() : [] });
}
