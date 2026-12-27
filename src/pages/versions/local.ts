import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer } from "react";

// Session memory only. AuthProvider clears this cache on account changes.
// Force a synchronous render on typing to keep the caret stable. The query is the only source of input.
export function useLocalInput<T>(user: number, course?: number) {
  const cache = useQueryClient();
  const key = ["versions-input", user, course];
  const { data } = useQuery<T | null>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: Infinity,
    structuralSharing: false,
  });
  const [, render] = useReducer((n: number) => n + 1, 0);
  function update(next?: T) {
    // A request from a previous mount may finish after the user has resumed editing.
    if (next === undefined && cache.getQueryData(key) !== data) return;
    cache.setQueryData(key, next ?? null);
    render();
  }
  return [data ?? undefined, update] as const;
}

export function useUnloadWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
