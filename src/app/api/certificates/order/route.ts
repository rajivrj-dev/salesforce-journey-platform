import { withBilling } from "@/lib/billing-api";
import { startCertificateOrder } from "@/lib/certificate-store";

/** Start certificate checkout: { level }. Only for a proctored pass the member holds. */
export async function POST(req: Request) {
  return withBilling(req, (userId, body) => startCertificateOrder(userId, body.level));
}
