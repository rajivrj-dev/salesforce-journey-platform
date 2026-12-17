"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HEARTBEAT_MS, type ProctorEventType, type ProctorState } from "@/lib/proctor-rules";

type ProctorEvent = { type: ProctorEventType; detail?: Record<string, string | number | boolean> };
export type ProctorReply = ProctorState & { ended: boolean };

/** Elements the app itself may add to <body>; anything else appearing mid-exam is logged. */
const OWN_BODY_TAGS = new Set(["next-route-announcer", "nextjs-portal", "script", "style", "link", "template"]);

/** Keys that copy, print, save, search or open developer tools. */
function blockedShortcut(e: KeyboardEvent): string | null {
  const k = e.key.toLowerCase();
  if (k === "f12") return "F12";
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.shiftKey && ["i", "j", "c", "k", "s"].includes(k)) return `Ctrl+Shift+${k.toUpperCase()}`;
  if (mod && e.altKey && ["i", "j", "c", "u"].includes(k)) return `Ctrl+Alt+${k.toUpperCase()}`;
  if (mod && ["c", "x", "v", "a", "p", "s", "u", "f", "g"].includes(k)) return `Ctrl+${k.toUpperCase()}`;
  return null;
}

export const fullscreenSupported = () => typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

/** True when the browser reports more than one screen (Chromium only; undefined elsewhere). */
export const extendedDisplay = () =>
  typeof window !== "undefined" && (window.screen as Screen & { isExtended?: boolean }).isExtended === true;

/**
 * Watches the page during a proctored attempt and reports to `endpoint`.
 * Leaving the page (tab, app, extension panel, full screen, navigation) is sent at once as a
 * strike; the server decides whether it ends the attempt. Copy, right-click and dev shortcuts are
 * blocked and reported as flags. A heartbeat lets the server notice when the page goes quiet.
 */
export function useProctor({
  endpoint,
  active,
  rootRef,
  onReply,
}: {
  endpoint: string;
  active: boolean;
  rootRef: React.RefObject<HTMLElement | null>;
  onReply: (r: ProctorReply) => void;
}) {
  const [inFullscreen, setInFullscreen] = useState(false);
  const [focused, setFocused] = useState(true);
  const activeRef = useRef(active);
  /** Set once the page itself ends the attempt; never cleared. */
  const stoppedRef = useRef(false);
  const onReplyRef = useRef(onReply);
  useEffect(() => {
    activeRef.current = active && !stoppedRef.current;
    onReplyRef.current = onReply;
  });

  const send = useCallback(
    async (events: ProctorEvent[], keepalive = false) => {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ events }),
          keepalive,
        });
        if (res.ok) onReplyRef.current((await res.json()) as ProctorReply);
      } catch {
        /* Offline: the server flags the silence from the missing heartbeats. */
      }
    },
    [endpoint],
  );

  /** Stops watching before the page closes full screen itself (after grading), so that isn't a strike. */
  const stop = useCallback(() => {
    stoppedRef.current = true;
    activeRef.current = false;
  }, []);

  useEffect(() => {
    const sync = () => setInFullscreen(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (!active) return;
    let lastStrike = 0;
    const lastFlag = new Map<string, number>();
    const seenTags = new Set<string>();

    const strike = (type: ProctorEventType, detail?: ProctorEvent["detail"]) => {
      if (!activeRef.current) return;
      // One action fires several events (blur, hidden, fullscreen exit): send the first.
      if (Date.now() - lastStrike < 1500) return;
      lastStrike = Date.now();
      void send([{ type, detail }]);
    };
    const flag = (type: ProctorEventType, detail?: ProctorEvent["detail"]) => {
      if (!activeRef.current) return;
      const key = `${type}:${detail?.key ?? ""}`;
      if (Date.now() - (lastFlag.get(key) ?? 0) < 10_000) return;
      lastFlag.set(key, Date.now());
      void send([{ type, detail }]);
    };

    const onVisibility = () => {
      if (document.hidden) strike("tab_hidden");
    };
    const onBlur = () => {
      setFocused(false);
      if (!document.hidden) strike("window_blur");
    };
    const onFocus = () => setFocused(true);
    const onFullscreen = () => {
      if (!document.fullscreenElement) strike("fullscreen_exit");
    };
    const onPageHide = () => {
      if (activeRef.current) void send([{ type: "page_left", detail: { how: "unload" } }], true);
    };
    const block = (type: ProctorEventType) => (e: Event) => {
      e.preventDefault();
      flag(type);
    };
    const onCopy = block("copy");
    const onCut = block("cut");
    const onPaste = block("paste");
    const onContext = block("context_menu");
    const prevent = (e: Event) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      const combo = blockedShortcut(e);
      if (!combo) return;
      e.preventDefault();
      e.stopPropagation();
      flag("blocked_shortcut", { key: combo });
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") flag("print_screen");
    };

    // Docked developer tools shrink the page inside a full-screen window.
    const devtools = setInterval(() => {
      if (!document.fullscreenElement) return;
      if (window.outerWidth - window.innerWidth > 160 || window.outerHeight - window.innerHeight > 160)
        flag("devtools", { gapW: window.outerWidth - window.innerWidth, gapH: window.outerHeight - window.innerHeight });
    }, 2000);

    // Extensions that read or annotate the page usually inject their own elements.
    const observer = new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes) {
          if (!(n instanceof Element)) continue;
          const tag = n.tagName.toLowerCase();
          if (OWN_BODY_TAGS.has(tag) || rootRef.current?.contains(n) || seenTags.has(tag) || seenTags.size >= 5) continue;
          seenTags.add(tag);
          void send([{ type: "dom_injection", detail: { tag, id: n.id.slice(0, 60) } }]);
        }
    });
    observer.observe(document.documentElement, { childList: true });
    observer.observe(document.body, { childList: true });

    const heartbeat = setInterval(() => void send([{ type: "heartbeat" }]), HEARTBEAT_MS);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("selectstart", prevent);
    document.addEventListener("dragstart", prevent);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      clearInterval(devtools);
      clearInterval(heartbeat);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("selectstart", prevent);
      document.removeEventListener("dragstart", prevent);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [active, send, rootRef]);

  // Navigating away inside the app (back button, a link) unmounts the exam: that's leaving the page.
  useEffect(
    () => () => {
      if (activeRef.current) void send([{ type: "page_left", detail: { how: "navigation" } }], true);
    },
    [send],
  );

  const enterFullscreen = useCallback(async () => {
    const el = rootRef.current;
    if (!el || document.fullscreenElement) return true;
    try {
      await el.requestFullscreen({ navigationUI: "hide" });
      return true;
    } catch {
      return false;
    }
  }, [rootRef]);

  return { inFullscreen, focused, send, stop, enterFullscreen };
}

export function exitFullscreen() {
  if (typeof document !== "undefined" && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}
