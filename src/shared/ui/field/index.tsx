import { Input } from "@/src/shared/ui/input";
import { useId } from "react";
import { AnyFieldApi } from "@tanstack/react-form";
import { TextArea } from "../textarea";

interface FormFieldProps {
  field: AnyFieldApi;
  placeholder?: string;
  label?: string;
  floatingLabel?: boolean;
  as?: "input" | "textarea";
  type?: "text" | "email" | "password" | "number";
}

export const FormField = ({
  field,
  placeholder,
  label,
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
        aria-describedby={hasError ? errorId : undefined}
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
      {hasError && (
        <p id={errorId} className="text-sm text-red">
          {field.state.meta.errors.map((el) => el.message).join(", ")}
        </p>
      )}
    </div>
  );
};
