import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDb, isDbConfigured, schema } from "@/db";

const cleanName = (name: string) => name.trim().slice(0, 40) || "Learner";

function createAuth() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: {
      // Production, this deployment's own Vercel URLs (previews), and local dev. Exact hosts only:
      // a wildcard like "salesforce-journey-platform*.vercel.app" would also trust other people's Vercel projects.
      allowedHosts: [
        "sfjourney.vercel.app",
        "salesforce-journey-platform.vercel.app",
        "localhost:3000",
        ...[process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter((h): h is string => Boolean(h)),
        ...(process.env.AUTH_ALLOWED_HOSTS?.split(",") ?? []),
      ],
      fallback: process.env.BETTER_AUTH_URL ?? "https://salesforce-journey-platform.vercel.app",
    },
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    databaseHooks: {
      user: {
        // Names show on the public leaderboard: keep them short even when the API is called directly.
        create: { before: async (u) => ({ data: { ...u, name: cleanName(u.name) } }) },
        update: { before: async (u) => ({ data: typeof u.name === "string" ? { ...u, name: cleanName(u.name) } : u }) },
      },
    },
    socialProviders: {
      ...(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
        ? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET } }
        : {}),
      ...(GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET
        ? { github: { clientId: GITHUB_CLIENT_ID, clientSecret: GITHUB_CLIENT_SECRET } }
        : {}),
    },
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth();
  return auth;
}

export const isAuthConfigured = () => isDbConfigured() && Boolean(process.env.BETTER_AUTH_SECRET);

/** Social sign-in buttons to show: only providers whose keys are set. */
export const socialProviders = () =>
  [
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? "google" : null,
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET ? "github" : null,
  ].filter(Boolean) as ("google" | "github")[];

/** The signed-in user's id, or null. Call only at request time. */
export async function currentUserId(): Promise<string | null> {
  if (!isAuthConfigured()) return null;
  const s = await getAuth().api.getSession({ headers: await headers() });
  return s?.user.id ?? null;
}
