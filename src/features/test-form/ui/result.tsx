import { ArrowLeft } from "lucide-react";
import type {
  TestResultResponseDTO,
  TestForStudentDTO,
} from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { AnswerContent } from "@/src/entity/question";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { formatDate, textWarning } from "../models/conditions";

export function Result({
  result,
  test,
  back,
  feedback,
}: {
  result: TestResultResponseDTO;
  test?: TestForStudentDTO;
  back?: () => void;
  feedback?: string;
}) {
  const warning = test && textWarning(test);
  const rules = test?.rules;
  const deferred =
    rules?.correct_answers === "after_close" &&
    rules.closes_at &&
    result.questions_results.some((q) => q.correct_option_ids === null);
  const hidden = result.questions_results.some(
    (q) => q.is_correct == null || q.correct_option_ids == null,
  );
  return (
    <section className="space-y-4 rounded-2xl bg-base p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="mb-1 text-lg font-semibold">
            Попытка №{result.attempt_number}
          </h2>
          <p className="text-2xl font-semibold">
            <span>
              {result.score == null ? "Ожидает оценки" : result.score + "%"}
            </span>
            {result.passed != null && (
              <span>
                {result.passed ? " · Тест пройден" : " · Тест не пройден"}
              </span>
            )}
          </p>
        </div>
        {back && (
          <Button variant="secondary" onClick={back}>
            <ArrowLeft size={18} aria-hidden />К попыткам
          </Button>
        )}
      </div>
      {feedback && <p className="whitespace-pre-wrap">{feedback}</p>}
      {warning && (
        <p className="rounded-xl bg-status-warning p-3 text-yellow">
          {warning}
        </p>
      )}
      {hidden && (
        <p className="rounded-xl bg-primary-subtitle p-3 text-sm">
          Часть разбора скрыта по правилам теста.{" "}
          {deferred && rules.closes_at
            ? "Правильные ответы откроются " + formatDate(rules.closes_at) + "."
            : "Если показ отложен, откройте попытку снова после закрытия теста."}
        </p>
      )}
      {result.questions_results.map((q, i) => {
        const labels = (ids: number[]) =>
          ids
            .map((id) => q.options.find((o) => o.id === id)?.content)
            .filter(Boolean)
            .join(", ");
        const text = q.student_answer?.text;
        return (
          <article
            key={q.question_id}
            className="space-y-2 border-t border-base-border pt-4"
          >
            <h3 className="text-sm font-medium text-dark-gray">
              Вопрос {i + 1}
            </h3>
            <div className="min-w-0 font-semibold">
              <MarkdownContent content={q.question_text} />
            </div>
            <p>
              Ваш ответ —{" "}
              {text || (
                <AnswerContent
                  content={
                    labels(q.student_answer?.selected_option_ids ?? []) ||
                    "Нет ответа"
                  }
                />
              )}
            </p>
            {q.is_correct != null && !text && (
              <p
                className={
                  q.is_correct
                    ? "font-medium text-green"
                    : "font-medium text-red"
                }
              >
                {q.is_correct ? "Верно" : "Неверно"}
              </p>
            )}
            {q.partial_score != null && (
              <p>
                Балл за вопрос — {q.partial_score}%
                {text && q.partial_score === 0
                  ? " · За текстовый ответ баллы пока не начисляются."
                  : ""}
              </p>
            )}
            {!!q.correct_option_ids?.length && (
              <p>
                Правильный ответ —{" "}
                <AnswerContent content={labels(q.correct_option_ids)} />
              </p>
            )}
            {q.hint_text && <p>Подсказка — {q.hint_text}</p>}
          </article>
        );
      })}
    </section>
  );
}
