import { type ReactNode, useCallback, useId, useRef } from "react";
import { CheckCircle2, CircleAlert, Clock3 } from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";
import { cn } from "@/src/shared/libs/utils";

export function MediaRow({
  title,
  status,
  error,
  action,
  busy,
  onAction,
  children,
  expanded,
  ready,
  secondary,
}: {
  title: string;
  status: string;
  error?: string;
  action?: string;
  busy?: boolean;
  onAction?: () => void;
  children?: ReactNode;
  expanded?: boolean;
  ready?: boolean;
  secondary?: boolean;
}) {
  const target = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const attachTrigger = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    trigger.current = button;
    if (statusRef.current === document.activeElement)
      button.focus({ preventScroll: true });
    return () => {
      if (document.activeElement === button) {
        // Wait for the new status text and ignore a Strict Mode ref reattach.
        queueMicrotask(() => {
          if (!button.isConnected && document.activeElement === document.body)
            statusRef.current?.focus({ preventScroll: true });
        });
      }
      trigger.current = null;
    };
  }, []);
  const Sign = error ? CircleAlert : ready ? CheckCircle2 : Clock3;
  return (
    <section
      aria-label={title}
      className="@container min-w-0 py-2 [overflow-wrap:anywhere] last:pb-0"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          onAction?.();
          trigger.current?.focus();
        }
      }}
    >
      <div className="flex flex-col gap-2 @lg:flex-row @lg:items-center @lg:gap-6">
        <div className="min-w-0 @lg:w-72">
          <Typography.Body bold>{title}</Typography.Body>
          <p
            role="status"
            ref={statusRef}
            tabIndex={-1}
            className={cn(
              "flex items-center gap-1.5 text-sm rounded-sm focus-visible:outline-2 focus-visible:outline-primary-hover",
              error ? "text-red" : ready ? "text-green" : "text-dark-gray",
            )}
          >
            <Sign size={16} className="shrink-0" aria-hidden />
            {status}
          </p>
          {error && (
            <p role="alert" className="text-sm text-red">
              {error}
            </p>
          )}
        </div>
        {action && (
          <Button
            ref={attachTrigger}
            type="button"
            className="shrink-0"
            variant={secondary ? "muted" : "secondary"}
            aria-busy={busy}
            aria-disabled={busy}
            aria-label={action + " · " + title}
            aria-expanded={expanded}
            aria-controls={expanded === undefined ? undefined : target}
            onClick={busy ? undefined : onAction}
          >
            {busy ? "Подождите…" : action}
          </Button>
        )}
      </div>
      <div id={target}>{children}</div>
    </section>
  );
}
