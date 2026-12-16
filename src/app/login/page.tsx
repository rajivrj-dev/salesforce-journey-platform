import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <header className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-500">
          Sign in to open the courses, take the level exams and see where you rank globally.
        </p>
      </header>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
