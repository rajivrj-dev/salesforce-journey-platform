import { ViewTransition } from "react";

/**
 * Templates remount on every page change, so this ViewTransition plays its
 * exit/enter pair on each navigation: the old page lifts away and the new one
 * settles in (CSS in globals.css, "Page transitions"). The header is anchored.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
