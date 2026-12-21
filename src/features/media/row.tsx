import { ReactNode, useId } from "react";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";

export function MediaRow({
  title,
  status,
  error,
  action,
  busy,
  onAction,
  children,
  expanded,
}: {
  title: string;
  status: string;
  error?: string;
  action?: string;
  busy?: boolean;
  onAction?: () => void;
  children?: ReactNode;
  expanded?: boolean;
}) {
  const target = useId();
  return (
    <section
      aria-label={title}
      className="min-w-0 [overflow-wrap:anywhere] border-t border-base-border py-4 last:pb-0"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Typography.Body bold>{title}</Typography.Body>
          <p role="status" className="text-sm text-dark-gray">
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
            type="button"
            className="shrink-0"
            variant="secondary"
            loading={busy}
            aria-label={action + " · " + title}
            aria-expanded={expanded}
            aria-controls={expanded === undefined ? undefined : target}
            onClick={onAction}
          >
            {action}
          </Button>
        )}
      </div>
      <div id={target} hidden={expanded === false}>
        {children}
      </div>
    </section>
  );
}
