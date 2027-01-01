import { useId, useState, type InputHTMLAttributes } from "react";
import { Input } from "@/src/shared/ui/input";
import { Select } from "@/src/shared/ui/select";
import { defaultProps } from "@/src/shared/ui/select/default-props";

export const answerTypes = [
  { value: "single", label: "Один ответ" },
  { value: "multiple", label: "Несколько ответов" },
];

const fieldClass = "grid min-w-0 content-start gap-1 text-base/6";

export function QuestionInput({
  label,
  ...props
}: Pick<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "name" | "defaultValue" | "required" | "pattern" | "maxLength" | "min" | "max"
> & { label: string }) {
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  return (
    <div className={fieldClass}>
      <label htmlFor={id}>{label}</label>
      <Input
        {...props}
        id={id}
        floatingLabel={false}
        aria-invalid={invalid}
        onInvalid={() => setInvalid(true)}
        onChange={(event) => {
          if (invalid) setInvalid(!event.currentTarget.validity.valid);
        }}
      />
    </div>
  );
}

export function QuestionSelect({
  label,
  name,
  options,
  initial,
  disabled,
  onChange,
}: {
  label: string;
  name: string;
  options: typeof answerTypes;
  initial: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className={fieldClass}>
      <label htmlFor={id}>{label}</label>
      <Select
        inputId={id}
        name={name}
        options={options}
        defaultValue={options.find((option) => option.value === initial)}
        isDisabled={disabled}
        isSearchable={false}
        menuPlacement="auto"
        classNames={{
          ...defaultProps.classNames,
          control: (state) => defaultProps.classNames.control(state) + " h-12",
          singleValue: () => "text-black",
        }}
        onChange={(option) => {
          if (option) onChange(option.value);
        }}
      />
    </div>
  );
}
