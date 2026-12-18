import "server-only";
import { randomInt } from "node:crypto";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getLevel } from "@/content/registry";
import { BillingError } from "@/lib/billing-store";
import { certificatePrice } from "@/lib/billing-rules";
import { examLevels } from "@/lib/exam-rules";
import { isBillingEnabled, orderSignatureOk, publicKeyId, razorpay, type RzpOrder } from "@/lib/razorpay";

const { certificate, examAttempt, proctorSession, user } = schema;

/** "SFJ-7KQ2-M9XD": short, readable over the phone, no 0/O/1/I. */
function newCertificateId() {
  const abc = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const part = () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join("");
  return `SFJ-${part()}-${part()}`;
}

type Pass = { attemptId: string; scorePct: number; passedAt: Date };

/**
 * The member's latest proctored pass of a level that an examiner would stand behind:
 * the proctor session ended clean, or an admin reviewed it and kept the result.
 * Returns why not, when there is no such pass.
 */
async function certifiablePass(userId: string, level: string): Promise<Pass | { reason: string }> {
  const rows = await getDb()
    .select({
      id: examAttempt.id,
      score: examAttempt.score,
      total: examAttempt.total,
      submittedAt: examAttempt.submittedAt,
      status: proctorSession.status,
      review: proctorSession.review,
    })
    .from(examAttempt)
    .leftJoin(proctorSession, and(eq(proctorSession.kind, "exam"), eq(proctorSession.refId, examAttempt.id)))
    .where(and(eq(examAttempt.userId, userId), eq(examAttempt.level, level), eq(examAttempt.passed, true)))
    .orderBy(desc(examAttempt.submittedAt));
  if (!rows.length) return { reason: "Pass this level's exam first." };
  const ok = rows.find((r) => r.status === "clean" || r.review === "cleared" || r.review === "excused");
  if (ok) return { attemptId: ok.id, scorePct: Math.round(((ok.score ?? 0) / ok.total) * 100), passedAt: ok.submittedAt ?? new Date() };
  if (rows.some((r) => r.status === "flagged" && !r.review)) return { reason: "Your pass is waiting for an integrity review. You can buy the certificate once it's cleared." };
  return { reason: "Certificates are issued for proctored passes. Pass the exam again under proctoring to get one." };
}

export type CertificateOption = {
  level: string;
  levelNumber: number;
  title: string;
  rupees: number;
  /** Set when the member already holds it. */
  certificateId: string | null;
  /** Why it can't be bought yet, or null when it can. */
  blocked: string | null;
};

/** Every level with an exam, and where the member stands on its certificate. */
export async function certificateOptions(userId: string): Promise<CertificateOption[]> {
  const issued = await getDb()
    .select({ id: certificate.id, level: certificate.level })
    .from(certificate)
    .where(and(eq(certificate.userId, userId), eq(certificate.status, "issued")));
  return Promise.all(
    examLevels().map(async (level) => {
      const lvl = getLevel(level)!;
      const has = issued.find((c) => c.level === level);
      const pass = has ? null : await certifiablePass(userId, level);
      return {
        level,
        levelNumber: lvl.number,
        title: lvl.title,
        rupees: certificatePrice(lvl.number),
        certificateId: has?.id ?? null,
        blocked: pass && "reason" in pass ? pass.reason : null,
      };
    }),
  );
}

export type CertificateCheckout = { keyId: string; orderId: string; amountPaise: number; certificateId: string; name: string; email: string; title: string };

/** Creates a Razorpay order for a level certificate the member has earned. */
export async function startCertificateOrder(userId: string, level: unknown): Promise<CertificateCheckout> {
  if (!isBillingEnabled()) throw new BillingError("Payments aren't switched on yet.", 503);
  if (typeof level !== "string" || !examLevels().includes(level)) throw new BillingError("This level has no certificate.", 404);
  const db = getDb();
  const [held] = await db
    .select({ id: certificate.id })
    .from(certificate)
    .where(and(eq(certificate.userId, userId), eq(certificate.level, level), eq(certificate.status, "issued")));
  if (held) throw new BillingError("You already have this certificate.", 409);
  const pass = await certifiablePass(userId, level);
  if ("reason" in pass) throw new BillingError(pass.reason, 409);
  const lvl = getLevel(level)!;
  const amountPaise = certificatePrice(lvl.number) * 100;
  const [u] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId));
  const checkout = (orderId: string, certificateId: string) => ({
    keyId: publicKeyId(),
    orderId,
    amountPaise,
    certificateId,
    name: u?.name ?? "",
    email: u?.email ?? "",
    title: `Level ${lvl.number}: ${lvl.title} certificate`,
  });
  // Reopen a recent unpaid order instead of making a new one, so a second tab can't pay twice.
  const [recent] = await db
    .select({ id: certificate.id, orderId: certificate.orderId })
    .from(certificate)
    .where(
      and(
        eq(certificate.userId, userId),
        eq(certificate.level, level),
        eq(certificate.status, "pending"),
        eq(certificate.amountPaise, amountPaise),
        gt(certificate.createdAt, new Date(Date.now() - 15 * 60_000)),
      ),
    )
    .orderBy(desc(certificate.createdAt))
    .limit(1);
  if (recent) return checkout(recent.orderId, recent.id);
  const id = newCertificateId();
  const order = await razorpay<RzpOrder>("POST", "/orders", {
    amount: amountPaise,
    currency: "INR",
    receipt: id,
    notes: { user_id: userId, level, certificate_id: id },
  });
  await db.insert(certificate).values({ id, userId, level, attemptId: pass.attemptId, orderId: order.id, amountPaise });
  return checkout(order.id, id);
}

/**
 * Issues the certificate for a paid order. Safe to call twice (checkout callback and webhook).
 * Returns the certificate id, or null if the order isn't ours.
 */
export async function issueForOrder(orderId: string, paymentId: string, paidPaise?: number): Promise<string | null> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(certificate).where(eq(certificate.orderId, orderId)).for("update");
    if (!c) return null;
    if (c.status === "issued") return c.id;
    if (c.status === "refund_due") return null;
    // One issuer at a time per member and level, so two paid orders can't both pass the check below.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`cert:${c.userId}:${c.level}`}))`);
    if (paidPaise !== undefined && paidPaise !== c.amountPaise) {
      console.error("[certificates] amount mismatch", orderId, paidPaise, c.amountPaise);
      return null;
    }
    const [already] = await tx
      .select({ id: certificate.id })
      .from(certificate)
      .where(and(eq(certificate.userId, c.userId), eq(certificate.level, c.level), eq(certificate.status, "issued")));
    if (already) {
      // Paid twice for the same level: keep the first, and record this payment so it gets refunded.
      await tx.update(certificate).set({ status: "refund_due", paymentId }).where(eq(certificate.id, c.id));
      console.error("[certificates] duplicate payment, refund due", orderId, paymentId);
      return already.id;
    }
    const [[u], [a]] = await Promise.all([
      tx.select({ name: user.name }).from(user).where(eq(user.id, c.userId)),
      tx.select().from(examAttempt).where(eq(examAttempt.id, c.attemptId)),
    ]);
    await tx
      .update(certificate)
      .set({
        status: "issued",
        paymentId,
        nameOnCertificate: u?.name ?? "Learner",
        scorePct: a ? Math.round(((a.score ?? 0) / a.total) * 100) : null,
        passedAt: a?.submittedAt ?? null,
        issuedAt: new Date(),
      })
      .where(eq(certificate.id, c.id));
    return c.id;
  });
}

/** Checkout's success callback for a certificate order. */
export async function confirmCertificateOrder(userId: string, body: Record<string, unknown>) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
  if (typeof orderId !== "string" || typeof paymentId !== "string") throw new BillingError("Missing payment details.");
  const [c] = await getDb()
    .select({ orderId: certificate.orderId })
    .from(certificate)
    .where(and(eq(certificate.orderId, orderId), eq(certificate.userId, userId)));
  if (!c || !orderSignatureOk(c.orderId, paymentId, signature)) throw new BillingError("We couldn't verify that payment.", 400);
  const id = await issueForOrder(c.orderId, paymentId);
  if (!id) throw new BillingError("We couldn't issue the certificate. Contact support with your payment id.", 409);
  return { certificateId: id };
}

export type PublicCertificate = {
  id: string;
  name: string;
  levelNumber: number;
  levelTitle: string;
  scorePct: number | null;
  passedAt: string | null;
  issuedAt: string;
  /** False when the exam pass behind it was voided after review. */
  valid: boolean;
};

/** A certificate as the public verify page shows it. Lookup is by its id, case-insensitive. */
export async function publicCertificate(rawId: string): Promise<PublicCertificate | null> {
  const id = rawId.toUpperCase();
  if (!/^SFJ-[2-9A-Z]{4}-[2-9A-Z]{4}$/.test(id)) return null;
  const db = getDb();
  const [c] = await db
    .select()
    .from(certificate)
    .where(and(eq(certificate.id, id), eq(certificate.status, "issued")));
  if (!c) return null;
  const [a] = await db.select({ passed: examAttempt.passed }).from(examAttempt).where(eq(examAttempt.id, c.attemptId));
  const lvl = getLevel(c.level);
  return {
    id: c.id,
    name: c.nameOnCertificate ?? "Learner",
    levelNumber: lvl?.number ?? 0,
    levelTitle: lvl?.title ?? c.level,
    scorePct: c.scorePct,
    passedAt: c.passedAt?.toISOString() ?? null,
    issuedAt: (c.issuedAt ?? c.createdAt).toISOString(),
    valid: Boolean(a?.passed),
  };
}

