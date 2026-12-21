import { cva } from "class-variance-authority";

export const BodyVariant = cva("font-ui text-[16px] leading-[24px]", {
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
