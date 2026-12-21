"use client";
import { forwardRef, useId, useRef } from "react";
import { cn } from "../../libs/utils";
import { InputProps } from "./props";
import { InputVariant } from "./variant";

export const Input = forwardRef<HTMLDivElement, InputProps>(
  (
    {
      className,
      size,
      type = "text",
      isValid,
      leftIcon,
      rightIcon,
      label,
      id,
      placeholder = label,
      floatingLabel = true,
      ...props
    },
    elementRef,
  ) => {
    const ref = useRef<HTMLInputElement>(null);
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const name = label ?? placeholder;
    const float =
      floatingLabel &&
      !!name &&
      type !== "search" &&
      ["text", "email", "password", "tel", "url", "number"].includes(type);
    const invalid =
      isValid === false ||
      props["aria-invalid"] === true ||
      props["aria-invalid"] === "true";

    return (
      <div
        className={`text-field text-field-single ${cn(
          InputVariant({ size }),
          float && leftIcon && "[--field-label-start:2.25rem]",
          className,
        )}`}
        data-invalid={invalid || undefined}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.focus();
        }}
        ref={elementRef}
      >
        {leftIcon}
        <input
          type={type}
          ref={ref}
          placeholder={placeholder || (float ? " " : undefined)}
          className="text-field-control w-full min-w-0 bg-transparent outline-none placeholder:text-dark-gray disabled:cursor-not-allowed"
          {...props}
          id={fieldId}
          aria-label={
            props["aria-label"] ??
            (props["aria-labelledby"] || float ? undefined : label)
          }
          aria-invalid={invalid || props["aria-invalid"]}
          data-floating-label={float || undefined}
          data-show-placeholder={
            (float && !!label && !!placeholder && placeholder !== label) ||
            undefined
          }
        />
        {float && (
          <label className="text-field-label truncate" htmlFor={fieldId}>
            {name}
          </label>
        )}
        {rightIcon}
      </div>
    );
  },
);
Input.displayName = "Input";
