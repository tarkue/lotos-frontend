"use client";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/src/shared/libs/utils";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";

export function MediaHeading({
  name,
  lesson = false,
  className,
}: {
  name: string;
  lesson?: boolean;
  className?: string;
}) {
  const fileId = useId();
  const id = lesson ? "lesson-heading" : fileId;
  const text = useRef<HTMLSpanElement>(null);
  const [expandable, setExpandable] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const element = text.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const line = parseFloat(getComputedStyle(element).lineHeight);
      setExpandable(element.scrollHeight > line * 2 + 1);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  const Heading = lesson ? Typography.Heading : Typography.Subtitle;
  const showEnd = !lesson && expandable && !expanded;
  const label = lesson ? "название урока" : "имя файла";
  return (
    <div className={cn("flex min-w-0 items-start gap-2", className)}>
      <Heading
        component={lesson ? "h1" : "h2"}
        id={id}
        className={cn(
          "min-w-0 flex-1 [overflow-wrap:anywhere]",
          lesson && "scroll-mt-[calc(var(--header-height)+2.25rem)]",
        )}
      >
        <span
          ref={text}
          className={
            expanded ? "block" : showEnd ? "line-clamp-1" : "line-clamp-2"
          }
        >
          {name}
        </span>
        {showEnd && (
          // Clip the start of the second line, keeping the real suffix and
          // extension intact. The first line already exposes the full name.
          <span
            aria-hidden
            dir="rtl"
            className="block truncate text-left select-none"
          >
            <bdi dir="ltr">{name}</bdi>
          </span>
        )}
      </Heading>
      {expandable && (
        <Button
          type="button"
          variant="ghost"
          size="none"
          aria-controls={id}
          aria-describedby={id}
          aria-expanded={expanded}
          aria-label={(expanded ? "Свернуть " : "Показать полное ") + label}
          className="size-11 shrink-0 rounded-lg text-primary-hover hover:bg-primary-subtitle"
          onClick={() => setExpanded(!expanded)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && expanded) {
              event.stopPropagation();
              setExpanded(false);
            }
          }}
        >
          <ChevronDown
            aria-hidden
            size={20}
            className={expanded ? "rotate-180" : undefined}
          />
        </Button>
      )}
    </div>
  );
}
