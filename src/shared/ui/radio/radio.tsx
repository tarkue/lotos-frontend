import { forwardRef, useId } from "react";
import { RadioButtonProps } from "./props";
import { RadioButtonVariant } from "./variant";
import { Icon } from "../icon";

export const RadioButton = forwardRef<HTMLInputElement, RadioButtonProps>(
  ({ variant, className, id, ...props }, ref) => {
    const internalId = useId();
    id = id === undefined ? internalId : id;

    return (
      <label
        className={RadioButtonVariant({
          variant,
          className: [
            "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
            className,
          ],
        })}
        htmlFor={id}
      >
        <div>
          {variant === "error" && (
            <Icon glyph="minus" color="white" size="20" />
          )}
        </div>
        <input type="radio" className="sr-only" id={id} ref={ref} {...props} />
      </label>
    );
  },
);
RadioButton.displayName = "RadioButton";
