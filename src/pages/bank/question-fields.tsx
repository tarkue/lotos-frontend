import { useId, useState, type InputHTMLAttributes } from "react";
import { Input } from "@/src/shared/ui/input";
export { SelectField as QuestionSelect } from "@/src/shared/ui/select/field";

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
