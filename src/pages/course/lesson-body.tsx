"use client";

import type { FocusEvent, ReactNode } from "react";

export function revealLessonFocus({
  target,
  currentTarget,
}: FocusEvent<HTMLElement>) {
  // Dialogs use a portal. The lesson link already positions the heading after navigation.
  if (
    !currentTarget.contains(target) ||
    target.id === "lesson-heading" ||
    !target.matches(":focus-visible")
  )
    return;
  const header = document.querySelector("header");
  if (!header) return;
  const top = target.getBoundingClientRect().top;
  const boundary = header.getBoundingClientRect().bottom;
  if (top < boundary + 4)
    target.scrollIntoView({ block: "center", behavior: "instant" });
}

export function LessonBody({ children }: { children: ReactNode }) {
  return (
    <div
      className="w-full min-h-full flex flex-col mt-9 gap-6"
      onFocusCapture={revealLessonFocus}
    >
      {children}
    </div>
  );
}
