"use client";

import { useState } from "react";
import Pagination from "@/src/shared/ui/pagination";
import { Button } from "@/src/shared/ui/button";
import { DOCUMENT_PAGE_SIZE } from "@/src/shared/api/documents";
import { errorMessage } from "@/src/features/document-requests/file";

// Only navigation belongs to this history entry. Files and form data stay in memory.
export function useDocumentView<T>(key: string, initial: T) {
  const [view, setView] = useState<T>(() =>
    typeof window === "undefined"
      ? initial
      : (window.history.state?.[key] ?? initial),
  );
  function update(next: T) {
    window.history.replaceState({ ...window.history.state, [key]: next }, "");
    setView(next);
  }
  return [view, update] as const;
}

// Returning through the mobile menu can restore the scroll position above the results.
export function revealPageStart(node: HTMLElement | null) {
  if (!node) return;
  const frame = requestAnimationFrame(() => {
    const bounds = node.getBoundingClientRect();
    const header =
      parseFloat(getComputedStyle(node).getPropertyValue("--header-height")) ||
      0;
    if (bounds.top < header || bounds.bottom > window.innerHeight)
      node.scrollIntoView({ block: "center" });
  });
  return () => cancelAnimationFrame(frame);
}

export function Pages({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <Pagination
      key={page}
      total={Math.ceil(total / DOCUMENT_PAGE_SIZE)}
      selected={page}
      onSelect={onPage}
    />
  );
}

export function FetchError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div role="alert">
      <p>{errorMessage(error)}</p>
      <Button type="button" variant="secondary" onClick={retry}>
        Повторить
      </Button>
    </div>
  );
}

export function statusLabel(date: string | null) {
  return date
    ? new Date(date).toLocaleString("ru-RU", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "Ожидается";
}
