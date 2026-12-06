"use client";
import { forwardRef, useId } from "react";
import { Icon } from "../icon";
import { CheckBoxProps } from "./props";
import { CheckboxVariant } from "./variant";

const Checkbox = forwardRef<HTMLInputElement, CheckBoxProps>(
  ({ variant, id, className, ...props }, ref) => {
    const internalId = useId();
    id = id === undefined ? internalId : id;

    return (
      <div
        className={CheckboxVariant({
          variant,
          className: `has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${className ?? ""}`,
        })}
      >
        <Icon
          glyph={variant === "error" ? "minus" : "done"}
          size="20"
          color="white"
          className="invisible group-has-checked:nth-[1]:visible"
        />
        <label
          htmlFor={id}
          className="cursor-pointer w-full h-full absolute"
        ></label>
        <input
          {...props}
          id={id}
          ref={ref}
          type="checkbox"
          className="sr-only"
        />
      </div>
    );
  },
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
