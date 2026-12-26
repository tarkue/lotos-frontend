import { useLayoutEffect, useRef } from "react";
import { Endpoint } from "../../models/endpoint-enum";

type NavigationEvents = EventTarget & { currentEntry: NavigationHistoryEntry };
type EntryChange = Event & {
  from: NavigationHistoryEntry;
  navigationType: NavigationType;
};

export function useSidebarScroll(visible: boolean) {
  const container = useRef<HTMLDivElement>(null);
  const positions = useRef(new WeakMap<NavigationHistoryEntry, number>());
  const pending = useRef<number | null>(null);

  useLayoutEffect(() => {
    const navigation = (window as Window & { navigation?: NavigationEvents })
      .navigation;
    if (!navigation) return;
    const onChange = (event: Event) => {
      const { from, navigationType } = event as EntryChange;
      if (navigationType === "replace") return;
      const catalog =
        location.pathname === Endpoint.ALL_COURSES && !location.hash;
      if (visible && catalog) positions.current.set(from, window.scrollY);
      // The outgoing document can be too short for native Back restoration.
      // Wait for the original panel before restoring that entry's position.
      pending.current =
        navigationType === "traverse"
          ? (positions.current.get(navigation.currentEntry) ?? null)
          : null;
      if (navigationType === "push" && visible && catalog) {
        pending.current = 0;
      }
    };
    navigation.addEventListener("currententrychange", onChange);
    return () => navigation.removeEventListener("currententrychange", onChange);
  }, [visible]);

  useLayoutEffect(() => {
    const y = pending.current;
    const element = container.current;
    if (y === null || (!visible && y !== 0) || !element) return;
    pending.current = null;
    const root = document.documentElement;
    root.scrollTop = y;
    if (root.scrollTop >= y) return;

    // Data can arrive after the sidebar. Stop as soon as the user takes over.
    const observer = new ResizeObserver(() => {
      root.scrollTop = y;
      if (root.scrollTop >= y) stop();
    });
    const events = ["pointerdown", "wheel", "keydown", "touchstart"];
    function stop() {
      observer.disconnect();
      for (const event of events) window.removeEventListener(event, stop, true);
    }
    observer.observe(element);
    for (const event of events)
      window.addEventListener(event, stop, { capture: true, passive: true });
    return stop;
  }, [visible]);
  return container;
}
