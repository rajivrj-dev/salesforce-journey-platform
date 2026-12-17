import { withLearner } from "@/lib/engagement-api";
import { ReminderError, reminderSettings, requestEmailReminders, setEmailOff } from "@/lib/reminders";

/** Which reminder channels this site offers and which the learner has on. */
export const GET = (req: Request) => withLearner(req, (userId) => reminderSettings(userId));

/** { action: "email-on" } sends a confirmation link; { action: "email-off" } stops email reminders. */
export const POST = (req: Request) =>
  withLearner(req, async (userId, body) => {
    if (body.action === "email-on") await requestEmailReminders(userId);
    else if (body.action === "email-off") await setEmailOff(userId);
    else throw new ReminderError("Unknown action.");
    return reminderSettings(userId);
  });
