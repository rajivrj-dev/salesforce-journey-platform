import { getAuth, isAuthConfigured } from "@/lib/auth";

const notConfigured = () =>
  Response.json({ message: "Sign-in isn't set up on this deployment yet." }, { status: 503 });

export async function GET(req: Request) {
  return isAuthConfigured() ? getAuth().handler(req) : notConfigured();
}

export async function POST(req: Request) {
  return isAuthConfigured() ? getAuth().handler(req) : notConfigured();
}
