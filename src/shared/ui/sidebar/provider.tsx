"use client";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { Sidebar } from "./sidebar";
import { useSidebarScroll } from "./use-sidebar-scroll";
import { cn } from "../../libs/utils";

const SidebarContext = createContext<((content: ReactNode) => void) | null>(
  null,
);

export function SidebarProvider({ children }: { children?: ReactNode }) {
  const pathname = usePathname();
  const [panel, setPanel] = useState<{
    pathname: string | null;
    content: ReactNode;
  }>();
  const setContent = useCallback(
    (content: ReactNode) => {
      setPanel({ pathname, content });
    },
    [pathname],
  );
  // Exclude the previous route's panel before Next measures the new page.
  const content = panel?.pathname === pathname ? panel?.content : null;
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
