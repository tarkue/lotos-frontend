"use client";
import { useEffect, type ReactNode } from "react";
import { useSidebar } from "./provider";

export function SidebarPortal({ children }: { children?: ReactNode }) {
  const setContent = useSidebar();
  useEffect(() => {
    setContent(children);
    return () => setContent(null);
  }, [children, setContent]);
  return null;
}
