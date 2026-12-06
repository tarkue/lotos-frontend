"use client";

import { useState, useSyncExternalStore } from "react";
import { useAuth } from "../../api/context/auth-context";
import { Checkbox } from "../checkbox";

const changeEvent = "lotos:task-progress";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function TaskProgress({
  scope,
  task,
  label,
  initialChecked,
}: {
  scope: string;
  task: string;
  label: string;
  initialChecked: boolean;
}) {
  const { user, isLoading } = useAuth();
  const key = `lotos:task-progress:v1:${user?.id ?? "guest"}:${scope}:${task}`;
  const [fallback, setFallback] = useState<{ key: string; checked: boolean }>();

  const saved = useSyncExternalStore(
    subscribe,
    () => {
      try {
        const value = window.localStorage.getItem(key);
        return value === null ? initialChecked : value === "true";
      } catch {
        return initialChecked;
      }
    },
    () => initialChecked,
  );

  return (
    <Checkbox
      aria-label={label}
      checked={fallback?.key === key ? fallback.checked : saved}
      disabled={isLoading}
      className="mt-0.5 shrink-0"
      onChange={(event) => {
        const checked = event.target.checked;
        try {
          window.localStorage.setItem(key, String(checked));
          setFallback(undefined);
          window.dispatchEvent(new Event(changeEvent));
        } catch {
          setFallback({ key, checked });
        }
      }}
    />
  );
}
