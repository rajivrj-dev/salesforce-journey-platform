import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <header className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">Save your progress</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Sign in to keep your XP and badges on every device and see where you rank globally.
        </p>
      </header>
      <LoginForm />
    </div>
  );
}
