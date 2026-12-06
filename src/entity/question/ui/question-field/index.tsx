"use client";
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
    <fieldset className="min-w-0 space-y-1">
      <RichEditor
        label={label}
        value={value}
        rows={2}
        onChange={(text) => onChange(text, checked)}
      />
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={checked}
          onChange={(e) => onChange(value, e.currentTarget.checked)}
        />{" "}
        Правильный ответ<span className="sr-only"> — {label}</span>
      </label>
    </fieldset>
  );
}
