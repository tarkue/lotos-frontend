import { cva } from "class-variance-authority";

const standard = "flex items-center justify-center gap-2 truncate font-semibold";

export const buttonVariants = cva(
  "font-ui text-base/6 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-hover disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        plain: "whitespace-normal",
        primary:
          standard +
          " bg-primary text-white enabled:hover:bg-primary-hover enabled:active:bg-primary-pressed disabled:bg-border-disabled disabled:text-dark-gray",
        secondary:
          standard +
          " border border-base-border bg-white text-black enabled:hover:bg-base-sunken enabled:active:bg-border-disabled disabled:bg-border-disabled disabled:text-dark-gray",
        muted:
          standard +
          " bg-base-raised text-black enabled:hover:bg-base-sunken enabled:active:bg-border-disabled disabled:text-dark-gray",
        danger:
          standard +
          " bg-danger text-white enabled:hover:bg-danger-hover enabled:active:bg-danger-pressed disabled:bg-border-disabled disabled:text-dark-gray",
        ghost: standard + " bg-transparent text-black font-normal",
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
