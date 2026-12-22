import type {
  CodeResult,
  CodeExample,
} from "@/src/shared/api/dto/code-homework.dto";

const verdicts: Record<CodeResult["status"], string> = {
  passed: "Пройден",
  wrong_answer: "Неверный ответ",
  compile_error: "Ошибка компиляции",
  runtime_error: "Ошибка выполнения",
  timeout: "Превышено время",
  output_limit: "Превышен лимит вывода",
};

export function CodeResults({
  results,
  examples,
}: {
  results: CodeResult[];
  examples?: CodeExample[];
}) {
  return (
    <div className="min-w-0 space-y-2" aria-live="polite">
      <p className="font-medium">
        Пройдено {results.filter((r) => r.status === "passed").length} из{" "}
        {results.length}
      </p>
      <ol className="divide-y rounded-lg border border-base-border px-3">
        {results.map((result, i) => (
          <li key={i} className="py-2">
            <p className="flex flex-wrap justify-between gap-1 text-sm">
              <span>
                {result.hidden ? "Скрытый" : "Открытый"} пример {i + 1}
              </span>
              <strong>{verdicts[result.status]}</strong>
            </p>
            {!result.hidden && result.status !== "passed" && (
              <div className="mt-1 text-sm">
                {result.status === "wrong_answer" && examples?.[i] && (
                  <>
                    <p>Ожидаемый вывод</p>
                    <pre className="whitespace-pre-wrap break-all">
                      {examples[i].stdout || "Пусто"}
                    </pre>
                  </>
                )}
                <p>Вывод программы</p>
                <pre className="whitespace-pre-wrap break-all">
                  {result.stdout || "Пусто"}
                </pre>
                {result.diagnostic && (
                  <pre className="whitespace-pre-wrap break-all">
                    {result.diagnostic}
                  </pre>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
