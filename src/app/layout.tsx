import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ProgressProvider } from "@/components/progress-provider";
import UserMenu from "@/components/user-menu";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Salesforce Journey Platform", template: "%s | Salesforce Journey Platform" },
  description:
    "Learn Salesforce the way consultants, developers, architects and production support teams actually work.",
};

const nav = [
  { href: "/path", label: "Learning path" },
  { href: "/errors", label: "Error Encyclopedia" },
  { href: "/war-rooms", label: "War Rooms" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/decisions", label: "Decisions" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <ProgressProvider>
        <header className="border-b border-zinc-200 dark:border-zinc-800">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
            <Link href="/" className="font-semibold tracking-tight">
              Salesforce Journey
            </Link>
            <nav className="flex flex-wrap gap-5 text-sm text-zinc-600 dark:text-zinc-400">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="hover:text-zinc-950 dark:hover:text-white">
                  {n.label}
                </Link>
              ))}
            </nav>
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">{children}</main>
        <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800">
          Independent learning resource. Not affiliated with or endorsed by Salesforce, Inc.
        </footer>
        </ProgressProvider>
      </body>
    </html>
  );
}
