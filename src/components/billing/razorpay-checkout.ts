"use client";

/**
 * Opens Razorpay's checkout widget. The script loads only when a member clicks Pay, from Razorpay's
 * own host (allowed in the CSP), so other pages never download it.
 */

type SuccessResponse = Record<string, string>;

type Options = {
  key: string;
  name: string;
  description: string;
  subscription_id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  prefill?: { name?: string; email?: string };
  notes?: Record<string, string>;
  theme?: { color: string };
  handler: (r: SuccessResponse) => void;
  modal?: { ondismiss?: () => void; confirm_close?: boolean };
};

type RazorpayCtor = new (o: Options) => { open(): void; on(event: string, cb: (r: { error?: { description?: string } }) => void): void };

declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

let loading: Promise<RazorpayCtor> | null = null;

function loadScript(): Promise<RazorpayCtor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Checkout didn't load.")));
    s.onerror = () => {
      loading = null;
      reject(new Error("Couldn't reach the payment page. Check your connection and try again."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Resolves with Razorpay's success fields (to send to our verify API), or null if the member closed
 * the window. A failed payment can be retried inside the widget; closing it after a failure rejects
 * with Razorpay's reason.
 */
export async function openCheckout(options: Omit<Options, "handler" | "modal" | "theme">): Promise<SuccessResponse | null> {
  const Razorpay = await loadScript();
  return new Promise((resolve, reject) => {
    let failure: string | null = null;
    const rzp = new Razorpay({
      ...options,
      theme: { color: "#2453e0" },
      handler: (r) => resolve(r),
      modal: { ondismiss: () => (failure ? reject(new Error(failure)) : resolve(null)), confirm_close: true },
    });
    rzp.on("payment.failed", (r) => {
      failure = r.error?.description ?? "The payment didn't go through.";
    });
    rzp.open();
  });
}

/** POST JSON to one of our APIs; throws with the server's message on failure. */
export async function postJson<T>(url: string, body: unknown = {}): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(data.message ?? "Something went wrong. Please try again.");
  return data;
}
