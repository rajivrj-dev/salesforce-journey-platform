import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import { ProgressChip } from "@/components/progress-chip";
import { SiteNav } from "@/components/site-nav";
import "./globals.css";
import { ProgressProvider } from "@/components/progress-provider";
import UserMenu from "@/components/user-menu";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Source_Serif_4({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Salesforce Journey Platform", template: "%s | Salesforce Journey Platform" },
  description:
    "Learn Salesforce the way consultants, developers, architects and production support teams actually work.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <ProgressProvider>
        <header data-chrome className="sticky top-0 z-40 border-b border-ink-100 bg-white/85 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-3">
            <Link href="/" className="flex items-center gap-2.5">
              <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
                <rect width="32" height="32" rx="9" fill="#1b41b8" />
                <path d="M7 23 L13 16 L18 19 L25 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="25" cy="9" r="3" fill="#f2b544" />
              </svg>
              <span className="leading-tight">
                <span className="block font-display text-[17px] font-semibold text-ink-900">Salesforce Journey</span>
                <span className="block text-[11px] text-ink-500">Beginner to Architect</span>
              </span>
            </Link>
            <SiteNav />
            <div className="flex items-center gap-3">
              <ProgressChip />
              <UserMenu />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
        <footer data-chrome className="border-t border-ink-100 bg-white py-8 text-center text-xs text-ink-500">
          Independent learning resource. Not affiliated with or endorsed by Salesforce, Inc.
        </footer>
        </ProgressProvider>
      </body>
    </html>
  );
}
