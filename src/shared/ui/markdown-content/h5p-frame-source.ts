"use client";

import { useEffect, useEffectEvent, useState } from "react";

export function useH5pFrameSource({
  enabled,
  key,
  resolveSource,
}: {
  enabled: boolean;
  key: string;
  resolveSource: () => Promise<string | undefined>;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    attempt: number;
    src?: string;
  }>();
  const load = useEffectEvent(resolveSource);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    async function resolve() {
      let src: string | undefined;
      try {
        src = await load();
      } catch {
        // A failed request leaves the same controls available for retry.
      }
      if (active) setResult({ key, attempt, src });
    }

    void Promise.resolve().then(() => {
      if (active) return resolve();
    });
    return () => {
      active = false;
    };
  }, [attempt, enabled, key]);

  const current =
    enabled && result?.key === key && result.attempt === attempt
      ? result
      : undefined;

  return {
    src: current?.src,
    loading: enabled && !current,
    failed: Boolean(current && !current.src),
    retry: () => setAttempt((previous) => previous + 1),
  };
}
