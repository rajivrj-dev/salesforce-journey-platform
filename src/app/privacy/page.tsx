import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <h2>What we collect</h2>
      <ul>
        <li>Your account: name, email and password (stored hashed), or your Google or GitHub sign-in.</li>
        <li>Your learning: lessons finished, exam and lab results, XP, streaks and community posts.</li>
        <li>During proctored exams: whether you left the page or used blocked shortcuts. No camera, microphone or screen recording.</li>
        <li>Payments: Razorpay handles card, UPI and bank details. We only receive payment and subscription ids, amounts and status.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To run your account, show your progress and rankings, grade exams, issue and verify certificates, send reminders you opted into, and handle payments and refunds.</p>
      <h2>What&apos;s public</h2>
      <p>Your name and XP on leaderboards, your community posts, and any certificate you buy (its verification page shows your name, level and score to anyone with the link).</p>
      <h2>Who we share it with</h2>
      <p>Only the services that run the site: hosting (Vercel), database (Neon), payments (Razorpay) and email (Resend). We don&apos;t sell your data.</p>
      <h2>Your choices</h2>
      <p>
        You can update your name in settings and ask us to delete your account and data: <ContactLine />.
      </p>
    </LegalPage>
  );
}
