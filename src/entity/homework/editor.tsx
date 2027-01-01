import { useId } from "react";
import { TextArea } from "@/src/shared/ui/textarea";
export function sourceError(value: string) {
  if (value.includes("\0")) return "Удалите нулевые байты из кода.";
  if (
    Array.from(value).length > 32768 ||
    new TextEncoder().encode(value).length > 65536
  )
    return "Допустимо до 32 768 символов и 64 КиБ.";
  return "";
}
export function CodeEditor({
  label,
  value,
  onChange,
  readOnly,
  wrap = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  wrap?: boolean;
}) {
  const id = useId();
  const error = sourceError(value);
  return (
    <>
      <TextArea
        aria-describedby={error ? id : undefined}
        aria-label={label}
        aria-invalid={!!error}
        wrap={wrap ? "soft" : "off"}
        rows={8}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        className="[&_textarea]:font-mono [&_textarea]:min-h-40"
        readOnly={readOnly}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={id} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
