import { AnyFieldApi } from "@tanstack/react-form";
import { FormField } from "../ui/field";
import { RadioField } from "../ui/radio";

export const createFieldProps = <T, V extends AnyFieldApi>(
  name: T,
  placeholder: string,
  type: "text" | "email" | "password" | "number" = "text",
  label: string = "",
  as: "input" | "textarea" = "input",
  options?: {
    externalLabel?: boolean;
    autoComplete?: string;
    hint?: string;
    labelSurface?: string;
  },
) => ({
  name,
  children: (field: V) => (
    <div className="flex flex-col gap-2 w-full">
      {label && (
        <label htmlFor={field.name} className="font-semibold text-dark-gray">
          {label}
        </label>
      )}
      <FormField
        field={field}
        placeholder={placeholder}
        label={label || undefined}
        hint={options?.hint}
        labelSurface={options?.labelSurface}
        autoComplete={options?.autoComplete}
        floatingLabel={options?.externalLabel ? false : undefined}
        type={type}
        as={as}
      />
    </div>
  ),
});

export const createFieldRadioProps = <T, V extends AnyFieldApi>(
  name: T,
  value: string,
  label: string,
) => ({
  name,

  children: (field: V) => (
    <RadioField
      field={label}
      checked={field.state.value == value}
      value={value}
      onChange={() => field.setValue(value)}
    />
  ),
});
