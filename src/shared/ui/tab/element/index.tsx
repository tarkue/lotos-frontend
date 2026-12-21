import { forwardRef } from "react";
import { TabElementProps } from "./props";
import { TabElementVariant } from "./variant";

export const TabElement = forwardRef<HTMLLIElement, TabElementProps>(
  ({ isActive, className, children, ...props }, ref) => {
    return (
      <li className="min-w-0" {...props} ref={ref}>
        <button
          type="button"
          aria-pressed={Boolean(isActive)}
          className={TabElementVariant({ isActive, className })}
        >
          <span
            className="block w-full min-w-0 truncate font-semibold"
            title={typeof children === "string" ? children : undefined}
          >
            {children}
          </span>
        </button>
      </li>
    );
  },
);
TabElement.displayName = "TabElement";
