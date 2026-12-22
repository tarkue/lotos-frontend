"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { cn } from "../../libs/utils";

const SidebarContext = createContext<((content: ReactNode) => void) | null>(
  null,
);

export function SidebarProvider({ children }: { children?: ReactNode }) {
  const [content, setContent] = useState<ReactNode>(null);
  const visible = content != null && content !== false;
  return (
    <SidebarContext.Provider value={setContent}>
      <div className="flex w-full min-w-0 flex-col md:flex-row">
        {visible && <Sidebar>{content}</Sidebar>}
        <div
          className={cn(
            "min-w-0 w-full",
            visible && "px-2 md:px-4 max-md:[&>div:first-child]:pt-0",
          )}
        >
          {children}
        </div>
      </div>
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const setContent = useContext(SidebarContext);
  if (!setContent) throw new Error("SidebarPortal требует SidebarProvider");
  return setContent;
}
