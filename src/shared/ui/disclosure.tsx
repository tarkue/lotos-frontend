"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/src/shared/libs/utils";
import { handleSelectEscape } from "./select/escape";
import { Button } from "./button";

type DisclosureProps = {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  triggerClassName?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  disabled?: boolean;
  closeOnEscape?: boolean;
};

export function Disclosure({
  label,
  children,
  className,
  triggerClassName,
  defaultOpen = false,
  open,
  onOpenChange,
  disabled,
  closeOnEscape,
}: DisclosureProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(defaultOpen);
  const visible = open ?? expanded;
  function change(next: boolean) {
    if (disabled) return;
    if (open === undefined) setExpanded(next);
    onOpenChange?.(next);
  }

  const canDismiss = closeOnEscape && visible && !disabled;
  function dismiss() {
    change(false);
    trigger.current?.focus();
  }

  return (
    <div
      data-disclosure=""
      className={cn("min-w-0", className)}
      onKeyDownCapture={(event) => {
        if (canDismiss) handleSelectEscape(event, dismiss);
      }}
      onKeyDown={(event) => {
        if (
          !canDismiss ||
          event.key !== "Escape" ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        dismiss();
      }}
    >
      <Button
        ref={trigger}
        type="button"
        variant="plain"
        size="none"
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-lg py-2 text-left font-semibold text-primary-hover wrap-anywhere hover:bg-base-sunken aria-disabled:cursor-not-allowed",
          triggerClassName,
        )}
        aria-expanded={visible}
        aria-controls={id}
        aria-disabled={disabled}
        onClick={() => change(!visible)}
      >
        {label}
        <ChevronDown
          aria-hidden
          size={20}
          className={cn("ml-auto shrink-0", visible && "rotate-180")}
        />
      </Button>
      <div id={id} hidden={!visible}>
        {children}
      </div>
    </div>
  );
}
