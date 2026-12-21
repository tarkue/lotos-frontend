import { cva } from "class-variance-authority";

export const CaptionVariant = cva("font-ui text-[14px] leading-[20px]", {
  variants: {
    bold: {
      true: "font-semibold",
      false: "font-normal",
    },
  },
  defaultVariants: {
    bold: false,
  },
});
