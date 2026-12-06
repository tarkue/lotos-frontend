"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CodeResult } from "@/src/shared/api/dto/code-homework.dto";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import type { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";
import { CodeResults } from "@/src/entity/homework/code-results";
import { codeError } from "./error";

const CodeEditor = dynamic(() => import("./editor"), { ssr: false });

export function CodeSolution({
  homework,
}: {
  homework: HomeworkStudentItemResponseDTO;
}) {
  const router = useRouter();
  const revision = homework.submission?.updated_at;
  const config = homework.code_config!;
  const [source, setSource] = useState(
    homework.submission?.text_answer ?? config.starter,
  );
  const [results, setResults] = useState(
    homework.submission?.code_results ?? null,
  );
  const [receipt, setReceipt] = useState<{
    revision?: string;
    source: string;
    rows: CodeResult[];
  } | null>(null);
  const local = receipt && receipt.revision === revision ? receipt : null;
  const saved =
    homework.submission && !homework.can_resubmit ? homework.submission : null;
  const submitted = !!saved || !!local;
  const shownSource = saved?.text_answer ?? local?.source ?? source;
  const shownResults = saved?.code_results ?? local?.rows ?? results;
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [error, setError] = useState("");
  async function check(action: "run" | "submit") {
    setError("");
    setBusy(action);
    try {
      const rows = await api.student.checkCode(homework, action, source);
      setResults(rows);
      if (action === "submit") setReceipt({ revision, source, rows });
    } catch (error) {
      setError(codeError(error));
    } finally {
      if (action === "submit") router.refresh();
      setBusy(null);
    }
  }
  return (
    <section className="my-4 min-w-0 space-y-3">
      <h3 className="font-medium">Решение</h3>
      <CodeEditor
        language={config.runtime.language}
        label="Код решения"
        value={shownSource}
        readOnly={!!busy || submitted}
        onChange={(code) => {
          setSource(code);
          setResults(null);
          setError("");
        }}
      />
      {submitted ? (
        <p role="status">Решение отправлено преподавателю.</p>
      ) : (
        <>
          <p className="text-sm">
            Запуск проверяет открытые примеры. При отправке проверяются и
            скрытые.
          </p>
          <div className="flex flex-wrap gap-2">
            {(["run", "submit"] as const).map((action) => (
              <Button
                type="button"
                key={action}
                variant={action === "run" ? "secondary" : "primary"}
                disabled={!!busy || !source.trim() || source.length > 32768}
                onClick={() => check(action)}
              >
                {busy === action
                  ? "Проверяем…"
                  : action === "run"
                    ? "Запустить"
                    : "Отправить решение"}
              </Button>
            ))}
          </div>
        </>
      )}
      {source.length > 32768 && (
        <p role="alert">Допустимо до 32 768 символов.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {submitted && shownSource !== source && (
        <details>
          <summary>Ваш неотправленный вариант</summary>
          <pre className="whitespace-pre-wrap break-all">{source}</pre>
        </details>
      )}
      {shownResults && <CodeResults results={shownResults} />}
    </section>
  );
}
