import { withBilling } from "@/lib/billing-api";
import { confirmCertificateOrder } from "@/lib/certificate-store";

/** Checkout success: { razorpay_order_id, razorpay_payment_id, razorpay_signature }. Returns { certificateId }. */
export async function POST(req: Request) {
  return withBilling(req, (userId, body) => confirmCertificateOrder(userId, body));
}
