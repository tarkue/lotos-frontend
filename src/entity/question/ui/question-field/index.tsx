"use client";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { useId } from "react";
import { TextArea } from "@/src/shared/ui/textarea";

export function QuestionField({
  value,
  checked,
  label,
  onChange,
}: {
  value: string;
  checked: boolean;
  label: string;
  onChange: (value: string, checked: boolean) => void;
}) {
  const id = useId();

  return (
    <fieldset className="min-w-0 overflow-visible rounded-xl border border-base-border">
      <div className="space-y-2 px-2 py-2">
        <label htmlFor={id} className="px-1 font-medium text-dark-gray">
          {label}
        </label>
        <TextArea
          id={id}
          rows={1}
          className="px-3 py-2 focus-within:ring-1 focus-within:ring-primary"
          placeholder="Введите ответ"
          value={value}
          onChange={(event) =>
            onChange(
              event.currentTarget.value.replace(/[\r\n]+/g, " "),
              checked,
            )
          }
        />
      </div>
      <div className="rounded-b-xl border-t border-base-border bg-base-raised px-3 py-2">
        <CheckboxField
          field="Правильный ответ"
          aria-label={`Правильный ответ — ${label}`}
          checked={checked}
          onChange={(event) => onChange(value, event.currentTarget.checked)}
        />
      </div>
    </fieldset>
  );
}
