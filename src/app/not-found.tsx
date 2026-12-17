import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[55vh] max-w-md place-items-center text-center">
      <div className="flex flex-col items-center gap-4">
        <span className="rounded-[14px] shadow-lg shadow-brand-700/20">
          <LogoMark className="block h-12 w-12" />
        </span>
        <h1 className="text-2xl font-semibold text-ink-900">This page isn&apos;t on the map</h1>
        <p className="text-ink-500">The link may be old, or the page has moved. Your journey continues from the map.</p>
        <div className="flex gap-3">
          <Link href="/journey" className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
            Open the journey map
          </Link>
          <Link href="/" className="rounded-full border border-ink-200 px-5 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
