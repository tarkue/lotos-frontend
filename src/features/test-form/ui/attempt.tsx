"use client";
import { Clock3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type {
  TestForStudentDTO,
  SubmitTestRequestDTO,
} from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { formatTime, textWarning } from "../models/conditions";
import {
  isTemporary,
  prepareAnswers,
  readDraft,
  saveDraft,
  type Draft,
} from "../models/draft";
import { Question } from "./question";

export function Attempt({
  test,
  remaining,
  busy,
  error,
  submit,
  refresh,
  draftKey,
  separate,
}: {
  test: TestForStudentDTO;
  remaining: number | null;
  busy: boolean;
  error?: string;
  submit: (data: SubmitTestRequestDTO) => void;
  refresh: () => void;
  draftKey?: string;
  separate?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(() => readDraft(draftKey));
  const [failed, setFailed] = useState(() => isTemporary(draftKey));
  const [missing, setMissing] = useState<number>();
  const form = useRef<HTMLFormElement>(null);
  const expired = remaining === 0 && !busy;
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (expired) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (expired || error || separate) alert.current?.focus();
  }, [expired, error, separate]);
  useEffect(() => {
    if (!failed || expired) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [failed, expired]);
  if (expired)
    return (
      <div className="space-y-4 rounded-2xl bg-base p-5">
        <p ref={alert} tabIndex={-1} role="alert" className="scroll-mt-28">
          Время попытки истекло. Несданные ответы не отправлены.
        </p>
        <Button onClick={refresh}>К попыткам</Button>
      </div>
    );
  const answers = prepareAnswers(test, draft);
  const empty = answers.filter(
    (a) => !a.answer.text && !a.answer.selected_option_ids?.length,
  );
  function firstMissing() {
    const id = empty[0]?.question_id;
    if (!id) return;
    setMissing(id);
    const field = form.current?.querySelector<HTMLInputElement>(
      '[name="' + id + '"]',
    );
    field?.focus({ preventScroll: true });
    const group = field?.closest("fieldset");
    if (
      group &&
      group.getBoundingClientRect().height < window.innerHeight - 185
    )
      group.scrollIntoView({ block: "start" });
    else field?.scrollIntoView({ block: "center" });
  }
  const warning = textWarning(test);
  const status = failed
    ? "Хранилище недоступно. При перезагрузке вкладки ответы пропадут."
    : Object.keys(draft).length
      ? "Черновик сохранён в этой вкладке."
      : "Черновик останется в этой вкладке.";
  return (
    <form
      ref={form}
      className="space-y-4 [&_button]:scroll-mt-44 [&_input]:scroll-mt-44"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement)
          e.preventDefault();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        if (empty.length) return firstMissing();
        submit({ answers });
      }}
    >
      <div className="sticky top-(--header-height) z-10 flex min-h-12 flex-wrap items-center justify-between gap-x-3 rounded-xl bg-base px-3 py-1 text-sm font-semibold sm:text-[16px]">
        <span>
          Ответов {answers.length - empty.length} из {answers.length}
        </span>
        {remaining !== null && (
          <>
            <span
              role="timer"
              className={
                "flex items-center gap-1 tabular-nums " +
                (remaining <= 60 ? "text-red" : "")
              }
            >
              <Clock3 size={16} aria-hidden />
              Осталось {formatTime(remaining)}
            </span>
            <span role="status" className="sr-only">
              {remaining <= 60
                ? "Осталась минута или меньше"
                : remaining <= 300
                  ? "Осталось пять минут или меньше"
                  : ""}
            </span>
          </>
        )}
        {empty.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            className="px-0 text-sm text-primary-hover hover:underline"
            onClick={firstMissing}
          >
            К пропуску
          </Button>
        )}
      </div>
      <p
        className={failed ? "text-sm text-red" : "text-sm text-dark-gray"}
        role={failed ? "alert" : "status"}
      >
        {status}{" "}
        {remaining !== null && "При выходе время идёт. Автоотправки нет."}
      </p>
      {warning && (
        <p className="rounded-xl bg-status-warning px-4 py-3 text-sm text-yellow">
          {warning}
        </p>
      )}
      <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1fr)_310px]">
        <fieldset
          className="min-w-0 space-y-4"
          disabled={busy}
          aria-label="Вопросы"
        >
          {test.questions.map((question, i) => (
            <Question
              key={question.id}
              number={i + 1}
              question={question}
              answer={draft[question.id] ?? {}}
              missing={missing === question.id}
              showHint={test.rules.hints === "immediate"}
              update={(value) => {
                const next = {
                  ...draft,
                  [question.id]: { ...draft[question.id], ...value },
                };
                setDraft(next);
                if (draftKey) setFailed(!saveDraft(draftKey, next));
                if (missing === question.id && !value.hint)
                  setMissing(undefined);
              }}
            />
          ))}
        </fieldset>
        <section className="min-w-0 rounded-2xl bg-base p-4 sm:p-6 min-[900px]:sticky min-[900px]:top-[calc(var(--header-height)+5rem)]">
          <h2 className="text-lg font-semibold">
            {empty.length
              ? "Без ответа — " + empty.length + " из " + answers.length
              : "Все вопросы заполнены"}
          </h2>
          <p className="mt-2 text-dark-gray">
            Проверьте ответы. После сдачи изменить их нельзя.
          </p>
          {separate && (
            <p
              role="alert"
              ref={error ? undefined : alert}
              tabIndex={-1}
              className="mt-3 scroll-mt-44 rounded-xl bg-status-warning p-3 text-yellow"
            >
              На сервере уже есть отдельные ответы. Они останутся без изменений.
              При завершении из черновика добавятся только недостающие ответы.
            </p>
          )}
          {error && (
            <p
              role="alert"
              ref={alert}
              tabIndex={-1}
              className="mt-3 scroll-mt-44 text-red"
            >
              Не удалось сдать попытку. {error}
            </p>
          )}
          {busy && (
            <p role="status" className="mt-3">
              Проверяем отправку…
            </p>
          )}
          <Button
            type="submit"
            loading={busy}
            className="mt-4 h-auto min-h-11 w-full whitespace-normal px-3 py-2"
          >
            {separate
              ? "Завершить с сохранёнными ответами"
              : error
                ? "Повторить отправку"
                : "Завершить попытку"}
          </Button>
        </section>
      </div>
    </form>
  );
}
