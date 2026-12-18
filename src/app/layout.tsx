import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import { ProgressChip } from "@/components/progress-chip";
import { MobileNav, SiteNav } from "@/components/site-nav";
import "./globals.css";
import { ProgressProvider } from "@/components/progress-provider";
import { browserCatalog } from "@/lib/catalog";
import UserMenu from "@/components/user-menu";
import { LogoMark } from "@/components/logo-mark";
import { RouteProgress } from "@/components/route-progress";
import { ClickEffects } from "@/components/click-effects";
import { MotionProvider } from "@/components/motion-provider";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Source_Serif_4({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Salesforce Journey Platform", template: "%s | Salesforce Journey Platform" },
  description:
    "Learn Salesforce the way consultants, developers, architects and production support teams actually work.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const catalog = await browserCatalog();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <ProgressProvider catalog={catalog}>
        <MotionProvider>
        <RouteProgress />
        <ClickEffects />
        <header data-chrome style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-40 border-b border-ink-100 bg-white/85 backdrop-blur">
          <div className="mx-auto flex h-[var(--header-h)] max-w-7xl items-center gap-6 px-4 sm:px-6">
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <LogoMark />
              <span className="leading-tight">
                <span className="block font-display text-[17px] font-semibold text-ink-900">Salesforce Journey</span>
                <span className="hidden text-[11px] text-ink-500 sm:block">Beginner to Architect</span>
              </span>
            </Link>
            <SiteNav />
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <ProgressChip />
              <UserMenu />
              <MobileNav />
            </div>
          </div>
        </header>
        {/* At least a screen tall, so the footer never starts on screen and jumps down as the page streams in. */}
        <main className="mx-auto min-h-[calc(100svh-var(--header-h))] w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
        <footer data-chrome className="border-t border-ink-100 bg-white py-8 text-center text-xs text-ink-500">
          <nav aria-label="Site policies" className="mb-3 flex flex-wrap justify-center gap-x-4 gap-y-1">
            <Link href="/pro" className="hover:text-brand-700">Pricing</Link>
            <Link href="/terms" className="hover:text-brand-700">Terms</Link>
            <Link href="/refunds" className="hover:text-brand-700">Refunds</Link>
            <Link href="/privacy" className="hover:text-brand-700">Privacy</Link>
            <Link href="/contact" className="hover:text-brand-700">Contact</Link>
          </nav>
          Independent learning resource. Not affiliated with or endorsed by Salesforce, Inc.
        </footer>
        </MotionProvider>
        </ProgressProvider>
      </body>
    </html>
  );
}
