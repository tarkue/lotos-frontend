"use client";

import { Root } from "@radix-ui/react-toggle";
import type { ComponentProps } from "react";
import { cn } from "@/src/shared/libs/utils";
import { buttonVariants } from "../button/variants";

export function Toggle({ className, ...props }: ComponentProps<typeof Root>) {
  return (
    <Root
      className={cn(
        buttonVariants({ variant: "ghost", size: "none" }),
        "size-8 shrink-0 rounded-md hover:bg-base-raised focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 data-[state=on]:bg-base-border data-[state=on]:text-primary",
        className,
      )}
      {...props}
    />
  );
}
