import type { CodeExample } from "@/src/shared/api/dto/code-homework.dto";
import { Button } from "@/src/shared/ui/button";
import { TextArea } from "@/src/shared/ui/textarea";

export function ExamplesEditor({
  hidden,
  examples,
  onChange,
}: {
  hidden?: boolean;
  examples: CodeExample[];
  onChange: (examples: CodeExample[]) => void;
}) {
  const title = hidden ? "Скрытые примеры" : "Открытые примеры";
  function update(index: number, key: keyof CodeExample, value: string) {
    onChange(
      examples.map((example, i) =>
        i === index ? { ...example, [key]: value } : example,
      ),
    );
  }
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="font-medium">{title}</legend>
      {hidden && (
        <p className="text-sm">
          Ученик увидит только результат проверки при отправке.
        </p>
      )}
      {examples.map((example, index) => (
        <div key={index} className="rounded-lg border border-base-border p-3">
          <div className="mb-2 flex items-center justify-between">
            <span>Пример {index + 1}</span>
            {(hidden || examples.length > 1) && (
              <Button
                type="button"
                aria-label={`Удалить пример ${index + 1} · ${title}`}
                variant="ghost"
                size="small"
                onClick={() => onChange(examples.filter((_, i) => i !== index))}
              >
                Удалить
              </Button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["stdin", "stdout"] as const).map((key) => (
              <label key={key} className="min-w-0 text-sm">
                {key === "stdin" ? "Ввод (stdin)" : "Ожидаемый вывод (stdout)"}
                <TextArea
                  maxLength={4096}
                  value={example[key]}
                  onChange={(e) => update(index, key, e.target.value)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={examples.length >= 5}
        onClick={() => onChange([...examples, { stdin: "", stdout: "" }])}
      >
        Добавить пример
      </Button>
    </fieldset>
  );
}
