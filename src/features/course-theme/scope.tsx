"use client";

import { useHeaderLogo } from "@/src/shared/ui/logo/header";
import { useLayoutEffect } from "react";
import { contrast, type Palette } from "./palette";
import { courseTokens } from "./tokens";
import styles from "./scope.module.css";

// Sidebar, selects and dialogs render in separate portals. Bind the tokens
// to the active page's lifetime, including when Next hides it for history.
export function CourseThemeScope({
  palette,
  logo,
}: {
  palette: Palette;
  logo?: string | number | null;
}) {
  useHeaderLogo(logo ?? null);
  const { primary, background, accent } = palette;
  useLayoutEffect(() => {
    const root = document.documentElement;
    const tokens = courseTokens({ primary, background, accent });
    const previous = Object.entries(tokens).map(([name, color]) => {
      const key = "--color-" + name;
      const old = root.style.getPropertyValue(key);
      root.style.setProperty(key, color);
      return { key, old };
    });
    const scope = tokens["course-scheme"]
      ? styles.course
      : tokens["base-gray"] && contrast(background, "#FFFFFF") < 1.1
        ? styles.whiteCanvas
        : null;
    if (scope) root.classList.add(scope);
    return () => {
      if (scope) root.classList.remove(scope);
      for (const { key, old } of previous) root.style.setProperty(key, old);
    };
  }, [primary, background, accent]);
  return null;
}
