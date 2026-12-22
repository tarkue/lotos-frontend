"use client";

import {
  CodeEditor,
  sourceError,
  CodeResults,
  codeError,
} from "@/src/entity/homework";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CodeResult } from "@/src/shared/api/dto/code-homework.dto";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import type { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";

export function CodeSolution({
  homework,
  executionEnabled,
}: {
  homework: HomeworkStudentItemResponseDTO;
  executionEnabled: boolean;
}) {
  const router = useRouter();
  const revision = homework.submission?.updated_at;
  const config = homework.code_config!;
  const [draft, setDraft] = useState<string>();
  const source = draft ?? homework.submission?.text_answer ?? config.starter;
  const [receipt, setReceipt] = useState<{
    revision?: string;
    source: string;
    rows: CodeResult[];
    action: "run" | "submit";
  }>();
  const local = receipt?.revision === revision ? receipt : undefined;
  const saved =
    homework.submission && !homework.can_resubmit ? homework.submission : null;
  const submitted = !!saved || local?.action === "submit";
  const shownSource = saved
    ? (saved.text_answer ?? "")
    : (local?.source ?? source);
  const shownResults = saved
    ? saved.code_results
    : (local?.rows ??
      (draft === undefined ? homework.submission?.code_results : null));
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [error, setError] = useState("");
  async function check(action: "run" | "submit") {
    if (busy || !executionEnabled || submitted) return;
    setError("");
    setBusy(action);
    try {
      const rows = await api.student.checkCode(homework, action, source);
      setReceipt({ revision, source, rows, action });
      if (action === "submit") {
        setDraft(undefined);
        router.refresh();
      }
    } catch (error) {
      setError(codeError(error));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="my-4 min-w-0 space-y-3">
      <h3 className="font-medium">Решение</h3>
      <CodeEditor
        label="Код решения"
        value={shownSource}
        readOnly={!executionEnabled || !!busy || submitted}
        onChange={(code) => {
          setDraft(code);
          setReceipt(undefined);
          setError("");
        }}
      />
      {submitted ? (
        <p role="status">Решение отправлено преподавателю.</p>
      ) : !executionEnabled ? (
        <p role="status">Запуск и отправка кода отключены.</p>
      ) : (
        <>
          <p className="text-sm">
            Запуск проверяет открытые примеры. При отправке проверяются и
            скрытые.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            {(["run", "submit"] as const).map((action) => (
              <Button
                type="button"
                key={action}
                className="focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                variant={action === "run" ? "secondary" : "primary"}
                aria-disabled={busy ? true : undefined}
                disabled={!source.trim() || !!sourceError(source)}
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

      {error && <p role="alert">{error}</p>}
      {submitted && draft !== undefined && shownSource !== source && (
        <details>
          <summary>Ваш неотправленный вариант</summary>
          <pre className="whitespace-pre-wrap break-all">{source}</pre>
        </details>
      )}
      {shownResults && (
        <CodeResults examples={config.public} results={shownResults} />
      )}
    </section>
  );
}
