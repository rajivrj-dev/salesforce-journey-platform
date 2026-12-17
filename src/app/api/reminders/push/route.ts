import { withLearner } from "@/lib/engagement-api";
import { removePushSubscription, reminderSettings, savePushSubscription } from "@/lib/reminders";

/** Save this browser's push subscription: { subscription: PushSubscriptionJSON }. */
export const POST = (req: Request) =>
  withLearner(req, async (userId, body) => {
    await savePushSubscription(userId, body.subscription);
    return reminderSettings(userId);
  });

/** Stop push reminders in this browser: { endpoint }. */
export const DELETE = (req: Request) =>
  withLearner(req, async (userId, body) => {
    await removePushSubscription(userId, body.endpoint);
    return reminderSettings(userId);
  });
