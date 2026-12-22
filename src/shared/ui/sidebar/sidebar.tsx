import { forwardRef } from "react";
import { cn } from "../../libs/utils";

export const Sidebar = forwardRef<
  HTMLElement,
  React.HTMLAttributes<HTMLElement>
>(({ className, children, ...props }, ref) => {
  return (
    <aside
      className={cn(
        "w-full min-w-0 [overflow-wrap:anywhere] pt-(--header-height) md:pt-0 md:w-[333px] md:shrink-0 md:h-[calc(100dvh-var(--header-height))] block relative",
        className,
      )}
      {...props}
      ref={ref}
    >
      <div className="flex flex-col bg-white border-r gap-4 px-4 py-5 md:h-[calc(100dvh-var(--header-height))] border-r-base-border w-full md:w-[333px] md:fixed md:top-(--header-height) overflow-y-auto">
        {children}
      </div>
    </aside>
  );
});
Sidebar.displayName = "Sidebar";
