import { cva } from "class-variance-authority";

export const InputVariant = cva(
  "text-field relative flex w-full min-w-0 cursor-text items-center gap-2 border rounded-lg px-3 text-base/6 font-ui",
  {
    variants: {
      size: {
        default: "min-h-12",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);
