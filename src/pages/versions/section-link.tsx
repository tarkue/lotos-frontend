import { useEffect, type ReactNode } from "react";
import { jumpLink } from "./model";

function reveal(section: HTMLElement) {
  section.focus({ preventScroll: true });
  section.scrollIntoView({ block: "start" });
}

// On Back, the draft and its history can arrive after browser scroll restoration.
export function useRestoreSection(ready: boolean, historyReady: boolean) {
  useEffect(() => {
    const marker = window.history.state?.versionsSection;
    if (
      !ready ||
      marker?.path !== location.pathname ||
      marker.time !== performance.timeOrigin
    )
      return;
    const listeners = new AbortController();
    let frame: number;
    function cancel() {
      listeners.abort();
      cancelAnimationFrame(frame);
      const state = { ...window.history.state };
      delete state.versionsSection;
      window.history.replaceState(state, "");
    }
    // A user who resumed typing or scrolling has already chosen where to work.
    for (const event of [
      "pointerdown",
      "keydown",
      "input",
      "wheel",
      "touchstart",
    ]) {
      window.addEventListener(event, cancel, {
        signal: listeners.signal,
        passive: true,
      });
    }
    if (marker.target !== "history" || historyReady) {
      frame = requestAnimationFrame(() => {
        cancel();
        const section = document.getElementById(marker.target);
        if (section) reveal(section);
      });
    }
    return () => {
      listeners.abort();
      cancelAnimationFrame(frame);
    };
  }, [ready, historyReady]);
}

// Native hash navigation can leave a catalog entry in the Next router's history.
export function SectionLink({
  target,
  children,
  className = "",
}: {
  target: "draft" | "conflict" | "save" | "history";
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={"#" + target}
      className={jumpLink + " " + className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
          return;
        const section = document.getElementById(target);
        if (!section) return;
        event.preventDefault();
        window.history.replaceState(
          {
            ...window.history.state,
            versionsSection: {
              path: location.pathname,
              time: performance.timeOrigin,
              target,
            },
          },
          "",
        );
        reveal(section);
      }}
    >
      {children}
    </a>
  );
}
