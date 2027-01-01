"use client";
import { Button } from "@/src/shared/ui/button";
import { cn } from "@/src/shared/libs/utils";
import { Icon } from "@/src/shared/ui/icon";
import { Link } from "@/src/shared/ui/link";
import { Typography } from "@/src/shared/ui/typography";
import { forwardRef, useState, useId } from "react";
import { MaterialCardProps } from "./props";
import { MaterialTypeIconGlyphMap } from "./models";
import { MaterialType } from "@/src/shared/api/exports";

export const MaterialCard = forwardRef<HTMLDivElement, MaterialCardProps>(
  ({ material, href, body, current, className, ...props }, ref) => {
    const [open, setOpen] = useState(false);
    const id = useId();
    if (material === undefined) {
      return <></>;
    }

    const content = (
      <div
        className={cn(
          "relative flex p-3 gap-2.5 w-full justify-between items-center bg-base-100 transition-colors duration-300 rounded-md",
          !material.is_locked &&
            "hover:bg-base-raised active:bg-base-sunken group-focus-visible/lesson:outline-2 group-focus-visible/lesson:-outline-offset-2 group-focus-visible/lesson:outline-primary-hover",
          current && "bg-primary-subtitle hover:bg-primary-subtitle",
          className,
        )}
        {...props}
        ref={ref}
      >
        <div className="flex gap-3 min-w-0 flex-1">
          <Icon
            size="20"
            color="light-gray"
            glyph={MaterialTypeIconGlyphMap[material.type as MaterialType]}
          />
          <Typography.Body
            title={material.title}
            className={cn(
              "min-w-0 w-full text-wrap [overflow-wrap:anywhere]",
              material.is_locked ? "text-gray" : "text-black",
              current !== undefined && "max-md:line-clamp-2",
              current && "font-semibold text-primary-hover",
            )}
          >
            {body ? (
              <Button
                variant="plain"
                size="none"
                type="button"
                className="w-full text-left [font-weight:inherit] after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:outline-primary-hover"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
              >
                {material.title}
              </Button>
            ) : (
              material.title
            )}
          </Typography.Body>
        </div>
        {material.is_completed && (
          <Icon
            glyph="done"
            color="green"
            size="20"
            role="img"
            aria-label="Изучено"
          />
        )}
        {material.is_locked && (
          <Icon
            glyph="lock"
            color={material.is_locked ? "light-gray" : "black"}
          />
        )}
      </div>
    );

    if (body !== undefined)
      return (
        <>
          {content}
          <div id={id} hidden={!open}>
            {open && body}
          </div>
        </>
      );
    if (material.is_locked) {
      return content;
    }

    return (
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className="group/lesson block w-full rounded-lg focus-visible:outline-none"
      >
        {content}
      </Link>
    );
  },
);
MaterialCard.displayName = "MaterialCard";
