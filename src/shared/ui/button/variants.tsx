import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "flex items-center justify-center gap-2 truncate font-ui text-base/6 font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-white enabled:hover:bg-primary-hover enabled:active:bg-primary-pressed disabled:bg-border-disabled disabled:text-dark-gray",
        secondary:
          "border border-base-border bg-white text-black enabled:hover:bg-base-sunken enabled:active:bg-border-disabled disabled:bg-border-disabled disabled:text-dark-gray",
        muted:
          "bg-base-raised text-black enabled:hover:bg-base-sunken enabled:active:bg-border-disabled disabled:text-dark-gray",
        danger:
          "bg-danger text-white enabled:hover:bg-danger-hover enabled:active:bg-danger-pressed disabled:bg-border-disabled disabled:text-dark-gray",
        ghost: "bg-transparent text-black font-normal",
      },
      size: {
        default: "h-11 rounded-lg px-5",
        small: "rounded-lg p-2",
        none: "p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);
