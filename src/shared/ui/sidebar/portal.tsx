"use client";
import { useLayoutEffect, type ReactNode } from "react";
import { useSidebar } from "./provider";

export function SidebarPortal({ children }: { children?: ReactNode }) {
  const setContent = useSidebar();
  useLayoutEffect(() => {
    setContent(children);
    return () => setContent(null);
  }, [children, setContent]);
  return null;
}
