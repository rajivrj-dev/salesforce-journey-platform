import { certName } from "@/lib/talent-rules";

export function OpenToWork() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
      Open to work
    </span>
  );
}

export function CertChip({ id }: { id: string }) {
  return <span className="rounded-md bg-gold-100 px-2 py-0.5 text-xs font-medium text-gold-600">{certName(id)}</span>;
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
