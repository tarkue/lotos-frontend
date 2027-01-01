"use client";
import { forwardRef, useId, useImperativeHandle, useRef } from "react";
import { FloatingLabel } from "../field/floating-label";
import { cn } from "../../libs/utils";
import { TextAreaProps } from "./props";
import { TextAreaVariant } from "./variant";

export const TextArea = forwardRef<HTMLDivElement, TextAreaProps>(
  (
    {
      className,
      size,
      isValid,
      leftIcon,
      rightIcon,
      textareaRef,
      label,
      labelSurface,
      id,
      placeholder = label,
      floatingLabel = true,
      ...props
    },
    elementRef,
  ) => {
    const ref = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(textareaRef, () => ref.current!, []);
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const name = label ?? placeholder;
    const float = floatingLabel && !!name;
    const invalid =
      isValid === false ||
      props["aria-invalid"] === true ||
      props["aria-invalid"] === "true";

    return (
      <div
        className={cn(
          TextAreaVariant({ size }),
          float && leftIcon && "[--field-label-start:2.25rem]",
          className,
        )}
        data-invalid={invalid || undefined}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.focus();
        }}
        ref={elementRef}
      >
        {leftIcon}
        <textarea
          ref={ref}
          rows={2}
          placeholder={placeholder || (float ? " " : undefined)}
          className="text-field-control w-full min-w-0 resize-none bg-transparent outline-none placeholder:text-dark-gray disabled:cursor-not-allowed"
          {...props}
          id={fieldId}
          aria-label={
            props["aria-label"] ??
            (props["aria-labelledby"] || float ? undefined : label)
          }
          aria-invalid={invalid || props["aria-invalid"]}
          data-floating-label={float || undefined}
          data-show-placeholder={
            (float && !!label && !!placeholder && placeholder !== label) || undefined
          }
        />
        {float && (
          <FloatingLabel htmlFor={fieldId} labelSurface={labelSurface}>
            {name}
          </FloatingLabel>
        )}
        {rightIcon}
      </div>
    );
  },
);
TextArea.displayName = "TextArea";
