"use client";

import { useEffect, useRef, useState } from "react";

export function useH5pFrameHeight(
  source: string | undefined,
  fallback: number,
) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [measurement, setMeasurement] = useState<{
    source: string;
    height: number;
  }>();

  useEffect(() => {
    if (!source) return;
    const origin = new URL(source).origin;
    const currentSource = source;

    function resize(event: MessageEvent) {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== origin
      )
        return;
      const { type, height } = event.data ?? {};
      if (type !== "lotos:h5p:height" || !Number.isFinite(height) || height < 1)
        return;
      setMeasurement({
        source: currentSource,
        height: Math.min(4096, Math.max(56, Math.ceil(height))),
      });
    }

    window.addEventListener("message", resize);
    return () => window.removeEventListener("message", resize);
  }, [source]);

  return {
    frame,
    height:
      measurement && measurement.source === source
        ? measurement.height
        : fallback,
  };
}
