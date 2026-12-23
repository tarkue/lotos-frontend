import { forwardRef } from "react";
import { PulseLoader } from "react-spinners";
import { ButtonProps } from "./props";
import { buttonVariants } from "./variants";

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, disabled, ...props }, ref) => (
    <button
      className={buttonVariants({ variant, size, className })}
      ref={ref}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || props["aria-busy"]}
    >
      {loading ? (
        <>
          <span className="sr-only">{children}</span>
          <span aria-hidden="true">
            <PulseLoader
              color="currentColor"
              size={6}
              margin={3}
              cssOverride={{ height: "24px", display: "flex", alignItems: "center" }}
            />
          </span>
        </>
      ) : children}
    </button>
  ),
);

Button.displayName = "Button";
export { buttonVariants };
