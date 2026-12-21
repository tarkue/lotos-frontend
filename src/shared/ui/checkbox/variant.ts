import { cva } from "class-variance-authority";

export const CheckboxVariant = cva(
  "relative flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm border-2 border-dark-gray bg-white group has-checked:border-transparent has-disabled:opacity-60",
  {
    variants: {
      variant: {
        default: "has-checked:nth-[1]:bg-primary",
        success: "has-checked:nth-[1]:bg-green",
        error: "has-checked:nth-[1]:bg-red",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
