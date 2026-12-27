import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type {
  MyTestAttemptSummaryDTO,
  TestForStudentDTO,
} from "@/src/shared/api/exports";
import { policies, visibility } from "@/src/entity/test";
import { Button } from "@/src/shared/ui/button";
import { formatDate, formatTime, textWarning } from "../models/conditions";

function attemptWord(count: number) {
  const category = new Intl.PluralRules("ru").select(count);
  return category === "one"
    ? "попытка"
    : category === "few"
      ? "попытки"
      : "попыток";
}

function duration(seconds?: number | null) {
  if (!seconds) return "Без лимита";
  return (
    "До " +
    Math.floor(seconds / 60) +
    " мин" +
    (seconds % 60 ? " " + (seconds % 60) + " с" : "")
  );
}

export function TestSummary({
  test,
  left,
  used = 0,
  activeNumber,
  children,
}: {
  test: TestForStudentDTO;
  left: number | null;
  used?: number;
  activeNumber?: number;
  children?: ReactNode;
}) {
  const rules = test.rules;
  const available =
    rules.max_attempts === null ? null : Math.max(0, rules.max_attempts - used);
  const showClock =
    left !== null &&
    (!!test.attempt_id || left <= (test.time_limit_seconds ?? 86400));
  const rows = [
    test.attempt_id
      ? ["Попытка", activeNumber ? "№" + activeNumber : "Идёт"]
      : available === null
        ? ["Попытки", "Без лимита"]
        : ["Осталось", available + " " + attemptWord(available)],
    showClock
      ? [test.attempt_id ? "Осталось" : "До закрытия", formatTime(left)]
      : [
          "Время",
          !test.time_limit_seconds && rules.closes_at
            ? "До закрытия"
            : duration(test.time_limit_seconds),
        ],
    ["Вопросов", test.num_questions],
    ["Для зачёта", test.pass_threshold + "%"],
  ];
  const warning = test.questions.length
    ? textWarning(test)
    : test.num_questions > 0 && available !== 0
      ? "Если есть текстовые ответы, баллы за них не начисляются."
      : null;
  const due = test.attempt_id ? test.deadline_at : rules.closes_at;
  return (
    <section
      className="min-w-0 rounded-2xl bg-base p-4 sm:p-6"
      aria-label="Условия теста"
    >
      <dl className="grid grid-cols-2 gap-4 min-[1080px]:grid-cols-4">
        {rows.map(([label, value], index) => (
          <div key={label}>
            <dt className="text-sm text-dark-gray">{label}</dt>
            <dd
              role={index === 1 && showClock ? "timer" : undefined}
              className="mt-1 text-lg font-semibold tabular-nums"
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {warning && <p className="mt-3 text-sm text-dark-gray">{warning}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-base-border pt-4">
        <div className="min-w-0 space-y-1">
          {rules.opens_at && (
            <p className="text-sm text-dark-gray">
              Открытие — {formatDate(rules.opens_at)}
            </p>
          )}
          {due && (
            <p className="font-semibold">
              Сдать до{" "}
              {formatDate(due, showClock || !!new Date(due).getSeconds())}
            </p>
          )}
          {test.attempt_id || available !== 0 ? (
            <p className="text-sm text-dark-gray">
              {test.time_limit_seconds || due
                ? "Таймер идёт без пауз. Автоотправки нет."
                : "Отправьте ответы, чтобы завершить попытку."}
            </p>
          ) : null}
        </div>
        {children}
      </div>
    </section>
  );
}

export function Rules({ test }: { test: TestForStudentDTO }) {
  const rules = test.rules;
  const shuffle =
    rules.shuffle_questions && rules.shuffle_options
      ? "Порядок вопросов и вариантов меняется."
      : rules.shuffle_questions
        ? "Вопросы перемешиваются."
        : rules.shuffle_options
          ? "Варианты ответов перемешиваются."
          : "Порядок вопросов и вариантов фиксирован.";
  return (
    <section className="min-w-0 rounded-2xl bg-base p-4 sm:p-6">
      <h2 className="mb-3 text-lg font-semibold">Как устроен тест</h2>
      <p className="mb-3 text-dark-gray">
        {rules.sample_size ? "Вопросы выбираются случайно. " : ""}
        {shuffle}
      </p>
      <dl className="divide-y divide-base-border">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
          <dt className="text-dark-gray">Максимум попыток</dt>
          <dd className="font-medium">{rules.max_attempts ?? "Без лимита"}</dd>
        </div>
        {(["hints", "mistakes", "correct_answers"] as const).map((key) => (
          <div
            key={key}
            className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3"
          >
            <dt className="text-dark-gray">{policies[key]}</dt>
            <dd className="font-medium">
              {rules[key] === "immediate"
                ? key === "hints"
                  ? "Во время теста"
                  : "При сдаче"
                : visibility[rules[key]]}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function History({
  attempts,
  show,
  busy,
}: {
  attempts: MyTestAttemptSummaryDTO[];
  show: (id: number) => void;
  busy: boolean;
}) {
  const completed = attempts.filter((a) => a.finished_at);
  return (
    <section className="min-w-0 space-y-3 rounded-2xl bg-base p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Мои попытки</h2>
      {!completed.length && (
        <p className="text-dark-gray">Завершённых попыток пока нет.</p>
      )}
      {completed.map((a) => {
        const score = a.score == null ? "Ожидает оценки" : a.score + "%";
        return (
          <Button
            key={a.id}
            id={"exam-attempt-" + a.id}
            onClick={() => show(a.id)}
            disabled={busy}
            variant="muted"
            aria-label={
              "Попытка №" +
              a.attempt_number +
              " · " +
              score +
              " · " +
              formatDate(a.finished_at!)
            }
            className="h-auto w-full scroll-mt-28 flex-wrap justify-between whitespace-normal px-3 py-3 text-left hover:underline"
          >
            <span className="min-w-0">
              Попытка №{a.attempt_number}
              <span className="block text-sm font-normal text-dark-gray">
                {formatDate(a.finished_at!)}
              </span>
            </span>
            <span className="ml-auto">{score}</span>
            <ChevronRight aria-hidden size={18} />
          </Button>
        );
      })}
    </section>
  );
}
