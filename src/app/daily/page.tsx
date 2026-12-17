import type { Metadata } from "next";
import DailyChallenge from "./daily-challenge";

export const metadata: Metadata = { title: "Daily challenge" };

/** Five questions, five minutes, the same for everyone each (UTC) day. */
export default function DailyPage() {
  return <DailyChallenge />;
}
