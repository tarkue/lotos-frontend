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
    <fieldset className="min-w-0 overflow-visible rounded-xl border border-base-border">
      <RichEditor
        label={label}
        value={value}
        rows={2}
        compact
        onChange={(text) => onChange(text, checked)}
      />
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
