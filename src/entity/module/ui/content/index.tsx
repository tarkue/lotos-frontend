"use client";
import { MaterialList } from "@/src/entity/material";
import { cn } from "@/src/shared/libs/utils";
import { Button } from "@/src/shared/ui/button";
import { ChevronDown } from "lucide-react";
import { forwardRef, useId, useState } from "react";
import { ModuleContentProps } from "./props";
import { Typography } from "@/src/shared/ui/typography";

export const ModuleContent = forwardRef<HTMLDivElement, ModuleContentProps>(
  ({ module, className, defaultChecked = false, ...props }, ref) => {
    const id = useId();
    const [open, setOpen] = useState(!defaultChecked);
    const hasMaterials = !!(
      "inline" in module ? module.inline : module.materials
    )?.length;
    const title = (
      <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
        <Typography.Caption bold className="select-none text-dark-gray">
          Модуль {module.position}
        </Typography.Caption>
        <Typography.Subtitle component="span">{module.title}</Typography.Subtitle>
      </span>
    );
    return (
      <div
        ref={ref}
        className={cn(
          "bg-white border-b border-base-border px-6 py-4 gap-3 flex flex-col items-center md:h-min w-full",
          className,
        )}
        {...props}
      >
        <h3 className="w-full">
          {hasMaterials ? (
            <Button
              type="button"
              variant="plain"
              size="none"
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg text-left"
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setOpen(!open)}
            >
              {title}
              <ChevronDown
                aria-hidden
                size={20}
                className={cn("shrink-0", open && "rotate-180")}
              />
            </Button>
          ) : (
            title
          )}
        </h3>
        {hasMaterials && (
          <div id={id} hidden={!open} className="w-full">
            {"inline" in module ? (
              <MaterialList inline={module.inline} />
            ) : (
              <MaterialList
                materials={module.materials ?? undefined}
                moduleId={module.id}
                courseId={module.course_id}
              />
            )}
          </div>
        )}
      </div>
    );
  },
);
ModuleContent.displayName = "ModuleContent";
