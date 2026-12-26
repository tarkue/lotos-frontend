import { useCallback, useSyncExternalStore } from "react";

export function useRemaining(
  deadline: string | null,
  opening: string | null = null,
) {
  const end = deadline ? Date.parse(deadline) : 0;
  const start = opening ? Date.parse(opening) : 0;
  const last = Math.max(start, end);
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!last) return () => {};
      const timer = setInterval(notify, 500);
      document.addEventListener("visibilitychange", notify);
      window.addEventListener("pageshow", notify);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", notify);
        window.removeEventListener("pageshow", notify);
      };
    },
    [last],
  );
  const seconds = useSyncExternalStore(
    subscribe,
    () => {
      const now = Date.now();
      if (start > now) return -1;
      return Math.max(0, Math.ceil((end - now) / 1000));
    },
    () => 0,
  );
  return {
    beforeOpen: seconds < 0,
    remaining: deadline && seconds >= 0 ? seconds : null,
  };
}
