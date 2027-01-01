import type { LabelSurfaceProps } from "../field/floating-label";
import { VariantProps } from "class-variance-authority";
import type { JSX, Ref } from "react";
import { TextAreaVariant } from "./variant";

export interface TextAreaProps
  extends
    Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "size">,
    LabelSurfaceProps,
    VariantProps<typeof TextAreaVariant> {
  textareaRef?: Ref<HTMLTextAreaElement>;
  leftIcon?: JSX.Element;
  rightIcon?: JSX.Element;
  isValid?: boolean;
  label?: string;
  floatingLabel?: boolean;
}
