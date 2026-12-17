import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDb, isDbConfigured, schema } from "@/db";

const cleanName = (name: string) => name.trim().slice(0, 40) || "Learner";

const hostOf = (url?: string) => url?.trim().replace(/^https?:\/\//, "").split(/[/?#]/)[0] || null;

/**
 * Hosts sign-in may run on. Covers the production domain and every Vercel alias
 * and preview of this deployment automatically (from Vercel's system env vars),
 * our known domains, and any custom domain listed in AUTH_ALLOWED_HOSTS
 * (comma separated, e.g. "learn.example.com,www.example.com").
 */
function allowedHosts() {
  const hosts = [
    // Exact hosts only: a wildcard like "sfjourney*.vercel.app" would also trust other people's Vercel projects.
    // Previews and aliases of this deployment come from Vercel's env vars below.
    "sfjourney.vercel.app",
    "salesforce-journey-platform.vercel.app",
    "localhost:3000",
    hostOf(process.env.BETTER_AUTH_URL),
    hostOf(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    hostOf(process.env.VERCEL_URL),
    hostOf(process.env.VERCEL_BRANCH_URL),
    ...(process.env.AUTH_ALLOWED_HOSTS?.split(",").map(hostOf) ?? []),
  ];
  return [...new Set(hosts.filter((h): h is string => Boolean(h)))];
}

function fallbackURL() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  const prod = hostOf(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  return prod ? `https://${prod}` : "https://sfjourney.vercel.app";
}

function createAuth() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: { allowedHosts: allowedHosts(), fallback: fallbackURL() },
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    session: {
      // A signed copy of the session rides in a short-lived cookie, so most checks
      // (the page gate, every API call) skip the database. Sign-out here clears it at once;
      // a session revoked elsewhere (another device, a password change) stops working within 2 minutes.
      cookieCache: { enabled: true, maxAge: 2 * 60 },
    },
    rateLimit: {
      // Shared across serverless instances (in-memory counts reset on every cold start).
      enabled: true,
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: 120,
      customRules: {
        // Password guessing and mass sign-ups. Counted per IP, and a whole class can share
        // one school network, so these stop scripts rather than people.
        "/sign-in/email": { window: 60, max: 40 },
        "/sign-up/email": { window: 60 * 60, max: 150 },
        "/change-password": { window: 60, max: 5 },
        // Read on every page load: keep it generous.
        "/get-session": false,
      },
    },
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
    advanced: {
      // The client's real IP for rate limits. Vercel sets these itself, so visitors can't fake them.
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"] },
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
