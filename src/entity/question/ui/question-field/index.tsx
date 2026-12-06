"use client";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { RichEditor } from "@/src/shared/ui/rich-editor";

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
  return (
    <fieldset className="min-w-0 space-y-3">
      <RichEditor
        label={label}
        value={value}
        rows={2}
        compact
        onChange={(text) => onChange(text, checked)}
      />
      <CheckboxField
        field="Правильный ответ"
        aria-label={`Правильный ответ — ${label}`}
        checked={checked}
        onChange={(event) => onChange(value, event.currentTarget.checked)}
      />
    </fieldset>
  );
}
