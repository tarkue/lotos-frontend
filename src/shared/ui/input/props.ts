import type { LabelSurfaceProps } from "../field/floating-label";
import { VariantProps } from "class-variance-authority";
import { JSX } from "react";
import { InputVariant } from "./variant";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    LabelSurfaceProps,
    VariantProps<typeof InputVariant> {
  leftIcon?: JSX.Element;
  rightIcon?: JSX.Element;
  isValid?: boolean;
  label?: string;
  floatingLabel?: boolean;
}
