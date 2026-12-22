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
      if (last <= Date.now()) return () => {};
      const timer = setInterval(() => {
        notify();
        if (Date.now() >= last) clearInterval(timer);
      }, 1000);
      return () => clearInterval(timer);
    },
    [last],
  );
  const now = useSyncExternalStore(
    subscribe,
    () => last - Math.max(0, Math.ceil((last - Date.now()) / 1000)) * 1000,
    () => 0,
  );
  return {
    beforeOpen: now < start,
    remaining: deadline ? Math.max(0, Math.ceil((end - now) / 1000)) : null,
  };
}
