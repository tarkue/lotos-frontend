import { Input } from "@/src/shared/ui/input";
import { useId } from "react";
import { AnyFieldApi } from "@tanstack/react-form";
import { TextArea } from "../textarea";
import type { LabelSurfaceProps } from "./floating-label";

interface FormFieldProps extends LabelSurfaceProps {
  field: AnyFieldApi;
  hint?: string;
  autoComplete?: string;
  placeholder?: string;
  label?: string;
  floatingLabel?: boolean;
  as?: "input" | "textarea";
  type?: "text" | "email" | "password" | "number";
}

export const FormField = ({
  field,
  hint,
  autoComplete,
  placeholder,
  label,
  labelSurface,
  floatingLabel = !label,
  as = "input",
  type = "text",
}: FormFieldProps) => {
  const errorId = useId();
  const hasError =
    !field.state.meta.isValid && field.state.meta.errors.length > 0;

  const Comp = as == "input" ? Input : TextArea;

  return (
    <div className="flex flex-col gap-1">
      <Comp
        id={field.name}
        placeholder={placeholder}
        aria-label={label}
        labelSurface={labelSurface}
        autoComplete={autoComplete}
        aria-describedby={hasError || hint ? errorId : undefined}
        floatingLabel={floatingLabel}
        type={type}
        value={
          field.state.value !== null && field.state.value !== undefined
            ? field.state.value
            : ""
        }
        onChange={(e) => field.handleChange(e.currentTarget.value)}
        onBlur={field.handleBlur}
        isValid={field.state.meta.isValid}
      />
      {hint && !hasError && (
        <p id={errorId} className="text-sm text-dark-gray">
          {hint}
        </p>
      )}
      {hasError && (
        <p id={errorId} className="text-sm text-red">
          {field.state.meta.errors.map((el) => el.message).join(", ")}
        </p>
      )}
    </div>
  );
};
