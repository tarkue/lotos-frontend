"use client";
import { useState } from "react";
import type {
  TestForStudentDTO,
  SubmitTestRequestDTO,
} from "@/src/shared/api/dto/student.dto";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
export function Attempt({
  test,
  remaining,
  busy,
  error,
  submit,
  refresh,
}: {
  test: TestForStudentDTO;
  remaining: number | null;
  busy: boolean;
  error?: string;
  submit: (data: SubmitTestRequestDTO) => void;
  refresh: () => void;
}) {
  const [hints, setHints] = useState<number[]>([]);
  const [missing, setMissing] = useState<number>();
  function answerProps(id: number) {
    return {
      name: String(id),
      "aria-invalid": missing === id,
      "aria-describedby": missing === id ? "missing-" + id : undefined,
    };
  }
  if (remaining === 0)
    return (
      <div className="space-y-4">
        <p role="alert">
          Время попытки истекло. Несданные ответы не отправлены.
        </p>
        <Button onClick={refresh}>К попыткам</Button>
      </div>
    );
  return (
    <form
      className="space-y-6"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const answers = test.questions.map(
          (q): SubmitTestRequestDTO["answers"][number] => {
            const selected = data.getAll(String(q.id));
            return {
              question_id: q.id,
              hint_used: hints.includes(q.id),
              answer:
                q.type === "text"
                  ? { text: String(selected[0] ?? "").trim() }
                  : { selected_option_ids: selected.map(Number) },
            };
          },
        );
        const empty = answers.find(
          (a) => !a.answer.text && !a.answer.selected_option_ids?.length,
        );
        if (empty) {
          setMissing(empty.question_id);
          event.currentTarget
            .querySelector<HTMLInputElement>(
              '[name="' + empty.question_id + '"]',
            )
            ?.focus();
          return;
        }
        submit({ answers });
      }}
    >
      {remaining !== null && (
        <div className="sticky top-(--header-height) z-10 bg-base py-3 font-medium tabular-nums">
          <span role="timer">
            Осталось {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </span>
          <p className="text-sm text-dark-gray">
            Отправьте ответы до конца отсчёта. Автоотправки нет.
          </p>
          <span className="sr-only" role="status">
            {remaining <= 60
              ? "Осталась минута или меньше"
              : remaining <= 300
                ? "Осталось пять минут или меньше"
                : ""}
          </span>
        </div>
      )}
      {test.questions.map((q, i) => (
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-2 border-t border-base-border pt-3"
          key={q.id}
          onChange={() => {
            if (missing === q.id) setMissing(undefined);
          }}
        >
          <legend className="pr-2 font-semibold">
            {i + 1}. {q.text}
          </legend>
          {q.type === "multiple" && (
            <p className="text-sm">Выберите все подходящие варианты</p>
          )}
          {q.type === "text" ? (
            <Input
              className="[&_input]:scroll-mt-48"
              {...answerProps(q.id)}
              aria-label="Ваш ответ"
            />
          ) : (
            q.options.map((o) => (
              <label
                key={o.id}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-base-border px-3 py-2 hover:bg-base-gray has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-primary"
              >
                <input
                  className="size-5 shrink-0 scroll-mt-40 accent-primary"
                  {...answerProps(q.id)}
                  type={q.type === "multiple" ? "checkbox" : "radio"}
                  value={o.id}
                />
                {o.content}
              </label>
            ))
          )}
          {missing === q.id && (
            <p id={"missing-" + q.id} role="alert" className="text-red">
              Ответьте на вопрос
            </p>
          )}
          {test.rules.hints === "immediate" &&
            q.hint_text &&
            (hints.includes(q.id) ? (
              <p role="status">Подсказка — {q.hint_text}</p>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setHints([...hints, q.id])}
              >
                Показать подсказку
              </Button>
            ))}
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="text-red">
          Не удалось сдать попытку. {error}
        </p>
      )}
      <Button type="submit" loading={busy} variant="primary">
        {error ? "Повторить отправку" : "Завершить попытку"}
      </Button>
    </form>
  );
}
