"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openCheckout, postJson } from "@/components/billing/razorpay-checkout";
import { LogoLoader } from "@/components/logo-loader";
import { Pending } from "@/components/spinner";
import { inr } from "@/lib/billing-rules";
import type { CertificateOption } from "@/lib/certificate-store";
import { useAppRouter } from "@/lib/use-app-router";

type Checkout = { keyId: string; orderId: string; amountPaise: number; certificateId: string; name: string; email: string; title: string };

export function CertificatesView() {
  const router = useAppRouter();
  const [data, setData] = useState<{ billing: boolean; certificates: CertificateOption[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/certificates")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.message ?? "Couldn't load your certificates.");
        setData(body);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  async function buy(level: string) {
    setBusy(level);
    setError(null);
    try {
      const c = await postJson<Checkout>("/api/certificates/order", { level });
      const r = await openCheckout({ key: c.keyId, order_id: c.orderId, amount: c.amountPaise, currency: "INR", name: "Salesforce Journey", description: c.title, prefill: { name: c.name, email: c.email } });
      if (!r) return setBusy(null);
      const { certificateId } = await postJson<{ certificateId: string }>("/api/certificates/verify", r);
      // The button keeps spinning until the certificate page has rendered.
      router.push(`/certificates/${certificateId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  if (!data && !error) return <LogoLoader size="section" className="min-h-72" />;

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {data && !data.billing && <p className="rounded-2xl bg-ink-50 p-4 text-sm text-ink-500">Certificates go on sale soon. Your exam passes are saved, so you can buy them once they do.</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {data?.certificates.map((c) => (
          <li key={c.level} className={`flex flex-col rounded-2xl border p-5 ${c.certificateId ? "border-gold-400 bg-gradient-to-br from-gold-100/60 to-white" : "border-ink-100 bg-white"}`}>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Level {c.levelNumber}</p>
            <p className="mt-1 font-display text-xl font-semibold text-ink-900">{c.title}</p>
            <div className="mt-4 flex flex-1 flex-wrap items-end justify-between gap-3">
              {c.certificateId ? (
                <>
                  <span className="text-sm text-ink-500">Issued · {c.certificateId}</span>
                  <Link href={`/certificates/${c.certificateId}`} className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-700">
                    View and share
                  </Link>
                </>
              ) : c.blocked ? (
                <>
                  <span className="max-w-xs text-sm text-ink-500">{c.blocked}</span>
                  <Link href="/exams" className="text-sm font-semibold text-brand-700 hover:underline">
                    Go to exams →
                  </Link>
                </>
              ) : (
                <>
                  <span className="font-display text-2xl font-semibold text-ink-900">{inr(c.rupees)}</span>
                  <button
                    type="button"
                    onClick={() => buy(c.level)}
                    disabled={!data.billing || busy !== null || router.pending}
                    className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    <Pending when={busy === c.level}>Buy certificate</Pending>
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
