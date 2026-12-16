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
import { lab as l0 } from "@/content/labs/sandbox-refresh-real-emails";
import { lab as l1 } from "@/content/labs/renewal-opportunity-automation";
import { lab as l2 } from "@/content/labs/invoice-lines-relationship";
import { lab as l3 } from "@/content/labs/regional-dashboard-running-user";
import { lab as l4 } from "@/content/labs/soql-inside-loop";
import { lab as l5 } from "@/content/labs/coverage-without-asserts";
import { lab as l6 } from "@/content/labs/ai-open-orders-query";
import { lab as l7 } from "@/content/labs/ai-hardcoded-api-key";
import { lab as l8 } from "@/content/labs/ai-tests-agree-with-code";
import { lab as l9 } from "@/content/labs/agent-email-prompt-injection";
import { lab as l10 } from "@/content/labs/agent-retry-loop-cost";
import { lab as l11 } from "@/content/labs/agent-stale-policy-grounding";
import { lab as l12 } from "@/content/labs/agent-handoff-lost-context";
import { lab as l13 } from "@/content/labs/agent-launch-test-gate";
import { lab as l14 } from "@/content/labs/agent-latency-cost-budget";

/**
 * Lab bodies, including verdicts and reveals. Server-only, so the answers reach the
 * browser only through what a page chooses to render after a stored submission.
 */
const bodies = new Map<string, LabBody>(
  [modelCustomers, shareStrategic, afterTrigger, contactRegion, erpRetry, paymentController, refundOverreach, summaryAccess, silentEscalation, l0, l1, l2, l3, l4, l5, l6, l7, l8, l9, l10, l11, l12, l13, l14].map(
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
