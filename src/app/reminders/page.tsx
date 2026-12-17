import type { Metadata } from "next";
import { Suspense } from "react";
import ReminderLink from "./reminder-link";

export const metadata: Metadata = { title: "Streak reminders", robots: { index: false } };

/** Landing for the signed links in reminder emails: confirm (?confirm=) or turn off (?unsubscribe=). Public. */
export default function RemindersPage() {
  return (
    <div className="mx-auto max-w-md">
      <Suspense>
        <ReminderLink />
      </Suspense>
    </div>
  );
}
