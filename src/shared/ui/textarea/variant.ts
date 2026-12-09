import { cva } from "class-variance-authority";

export const TextAreaVariant = cva(
  "text-field relative flex w-full min-w-0 cursor-text items-start gap-2 border rounded-lg px-3 text-base/6 font-ui",
  {
    variants: {
      size: {
        default: "min-h-12 py-3",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);
