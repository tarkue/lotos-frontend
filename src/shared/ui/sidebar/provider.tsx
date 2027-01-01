"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { useSidebarScroll } from "./use-sidebar-scroll";
import { cn } from "../../libs/utils";

const SidebarContext = createContext<((content: ReactNode) => void) | null>(
  null,
);

export function SidebarProvider({ children }: { children?: ReactNode }) {
  // The outgoing and incoming portals update this slot in the same layout
  // phase. React can reconcile the existing sidebar before the browser paints.
  const [content, setContent] = useState<ReactNode>(null);
  const visible = content != null && content !== false;
  const container = useSidebarScroll(visible);
  return (
    <SidebarContext.Provider value={setContent}>
      <div ref={container} className="flex w-full min-w-0 flex-col md:flex-row">
        {visible && <Sidebar>{content}</Sidebar>}
        <div className={cn("min-w-0 w-full", visible && "px-2 md:px-4")}>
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
