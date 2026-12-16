import "server-only";
import { labs, type LabEntry } from "@/content/registry";
import type { LabBody } from "@/content/labs/types";
import { lab as modelCustomers } from "@/content/labs/model-globalmart-customers";
import { lab as shareStrategic } from "@/content/labs/share-strategic-accounts";
import { lab as afterTrigger } from "@/content/labs/after-trigger-read-only";
import { lab as contactRegion } from "@/content/labs/ai-contact-region-trigger";
import { lab as erpRetry } from "@/content/labs/ai-erp-flow-retry";
import { lab as paymentController } from "@/content/labs/ai-payment-history-controller";
import { lab as refundOverreach } from "@/content/labs/agent-refund-overreach";
import { lab as summaryAccess } from "@/content/labs/agent-account-summary-access";
import { lab as silentEscalation } from "@/content/labs/agent-silent-escalation-postmortem";

/**
 * Lab bodies, including verdicts and reveals. Server-only, so the answers reach the
 * browser only through what a page chooses to render after a stored submission.
 */
const bodies = new Map<string, LabBody>(
  [modelCustomers, shareStrategic, afterTrigger, contactRegion, erpRetry, paymentController, refundOverreach, summaryAccess, silentEscalation].map(
    (b) => [b.slug, b],
  ),
);

export type Lab = LabEntry & { body: LabBody };

export function getLab(slug: string): Lab | null {
  const entry = labs.find((l) => l.slug === slug);
  const body = bodies.get(slug);
  return entry && body ? { ...entry, body } : null;
}

/** What the browser may see before submitting: no verdicts, explanations or reveal. */
export type PublicLab = Pick<LabBody, "slug" | "context" | "mentalModel" | "evidence" | "task" | "prompt"> & { options: string[] };

export function publicLab(body: LabBody): PublicLab {
  // Copy only the public fields, so anything added to LabBody later stays private by default.
  const { slug, context, mentalModel, evidence, task, prompt, options } = body;
  return { slug, context, mentalModel, evidence, task, prompt, options: options.map((o) => o.label) };
}

/** Index of the best option. */
export const bestOption = (body: LabBody) => body.options.findIndex((o) => o.verdict === "best");
