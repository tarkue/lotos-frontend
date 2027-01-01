"use client";

import { Disclosure } from "@/src/shared/ui/disclosure";
import {
  canAnswerHomework,
  CodeEditor,
  useHomeworkDraft,
  sourceError,
  CodeResults,
  codeError,
} from "@/src/entity/homework";
import { WrapText } from "lucide-react";
import { Toggle } from "@/src/shared/ui/toggle";
import { Typography } from "@/src/shared/ui/typography";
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
  const { text: draft, setText, clearDraft } = useHomeworkDraft(homework);
  const [wrap, setWrap] = useState(true);
  const source = draft ?? homework.submission?.text_answer ?? config.starter;
  const [receipt, setReceipt] = useState<{
    revision?: string;
    source: string;
    rows: CodeResult[];
    action: "run" | "submit";
  }>();
  const local = receipt?.revision === revision ? receipt : undefined;
  const saved = canAnswerHomework(homework) ? null : homework.submission;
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
        clearDraft();
        router.refresh();
      }
    } catch (error) {
      setError(codeError(error));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <Typography.Subtitle>Решение</Typography.Subtitle>
        <Toggle
          className="size-11"
          aria-label="Перенос строк"
          title="Перенос строк"
          pressed={wrap}
          onPressedChange={setWrap}
        >
          <WrapText size={20} />
        </Toggle>
      </div>
      <CodeEditor
        label="Код решения"
        wrap={wrap}
        value={shownSource}
        readOnly={!executionEnabled || !!busy || submitted}
        onChange={(code) => {
          setText(code);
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
          <p className="text-sm text-dark-gray">
            Запуск проверяет открытые примеры. При отправке проверяются и
            скрытые.
          </p>
          <div className="flex flex-col gap-2 @lg:flex-row @lg:flex-wrap">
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

      {error && (
        <p role="alert" className="text-red [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
      {submitted && draft !== undefined && shownSource !== source && (
        <Disclosure label="Ваш неотправленный вариант">
          <pre className="whitespace-pre-wrap break-all">{source}</pre>
        </Disclosure>
      )}
      {shownResults && (
        <CodeResults examples={config.public} results={shownResults} />
      )}
    </section>
  );
}
