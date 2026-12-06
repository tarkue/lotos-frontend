"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { SidebarPortal } from "@/src/shared/ui/sidebar";

const query = "(min-width: 768px)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function ModuleNavigation({ children }: { children: ReactNode }) {
  const desktop = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
  if (desktop) return <SidebarPortal>{children}</SidebarPortal>;
  return (
    <details className="mt-3 w-full rounded-lg bg-white p-3">
      <summary className="cursor-pointer font-medium">
        Содержание модуля
      </summary>
      <nav
        aria-label="Содержание модуля"
        className="mt-3 flex min-w-0 flex-col gap-3"
      >
        {children}
      </nav>
    </details>
  );
}
