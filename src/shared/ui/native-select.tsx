import type { ComponentProps } from "react";
import { cn } from "@/src/shared/libs/utils";
export function NativeSelect({
  className,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={cn(
        "block h-11 w-full min-w-0 rounded-lg border border-base-border bg-white px-2 focus-visible:outline-primary-hover",
        className,
      )}
    />
  );
}
