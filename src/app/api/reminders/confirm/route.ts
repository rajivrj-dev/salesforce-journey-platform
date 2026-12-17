import { withoutSession } from "@/lib/engagement-api";
import { confirmEmailReminders } from "@/lib/reminders";

/** Confirms email reminders from the signed link in the confirmation email: { token }. */
export const POST = (req: Request) => withoutSession(req, (body) => confirmEmailReminders(body.token));
