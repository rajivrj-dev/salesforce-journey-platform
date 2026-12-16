import { isAuthConfigured, socialProviders } from "@/lib/auth";

/** Tells the client whether sign-in works here and which social buttons to show. */
export async function GET() {
  return Response.json({ enabled: isAuthConfigured(), providers: isAuthConfigured() ? socialProviders() : [] });
}
