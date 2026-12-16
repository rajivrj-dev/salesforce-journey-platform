import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { isAuthConfigured, getAuth } from "@/lib/auth";
import { MemberHome } from "./member-home";
import { Landing } from "./landing";

/** Signed out: the sign-in landing page. Signed in: the learner's home. */
export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  await connection(); // decide per request, not at build time
  if (!isAuthConfigured()) return <MemberHome />;
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session ? <MemberHome /> : <Landing />;
}
