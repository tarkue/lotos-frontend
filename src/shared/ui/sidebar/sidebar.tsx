import { forwardRef } from "react";
import { cn } from "../../libs/utils";

export const Sidebar = forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement>
>(({ className, children, ...props }, ref) => {
  return (
    <aside
      className={cn(
        "w-full min-w-0 [overflow-wrap:anywhere] md:w-(--sidebar-width) md:shrink-0 md:h-[calc(100dvh-var(--header-height))] block relative",
        className,
      )}
      {...props}
      ref={ref}
    >
      <div className="flex flex-col bg-white md:border-r gap-3 px-3 py-3 md:h-[calc(100dvh-var(--header-height))] border-r-base-border w-full md:w-(--sidebar-width) md:fixed md:top-(--header-height) overflow-y-auto">
        {children}
      </div>
    </aside>
  );
});
Sidebar.displayName = "Sidebar";
