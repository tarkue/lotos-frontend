"use client";

import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  /** Only for content the reader can already reveal without an access check. */
  searchable?: boolean;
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
  searchable = false,
}: DisclosureProps) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(defaultOpen);
  const visible = open ?? expanded;
  const change = useCallback(
    (next: boolean) => {
      if (disabled) return;
      if (open === undefined) setExpanded(next);
      onOpenChange?.(next);
    },
    [disabled, open, onOpenChange],
  );

  useLayoutEffect(() => {
    const node = panel.current;
    if (!node || visible) return;
    // React renders hidden as a boolean. Opt in after hydration so that
    // server HTML and browsers without beforematch still start collapsed.
    if (!searchable || disabled || (open !== undefined && !onOpenChange)) {
      node.setAttribute("hidden", "");
      return;
    }
    node.setAttribute("hidden", "until-found");
    const reveal = (event: Event) => {
      // Nested panels receive their own beforematch, which also bubbles.
      if (event.target === node) change(true);
    };
    node.addEventListener("beforematch", reveal);
    return () => node.removeEventListener("beforematch", reveal);
  }, [visible, searchable, disabled, open, onOpenChange, change]);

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
      <div ref={panel} id={id} hidden={!visible}>
        {children}
      </div>
    </div>
  );
}
