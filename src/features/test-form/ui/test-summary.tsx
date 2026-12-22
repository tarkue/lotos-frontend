import type {
  TestForStudentDTO,
  TestResultResponseDTO,
} from "@/src/shared/api/dto/student.dto";
import { policies, visibility } from "@/src/entity/test";
export function TestSummary({
  test,
  left,
}: {
  test: TestForStudentDTO;
  left: number | null;
}) {
  const r = test.rules;
  const rows = [
    ["Вопросов в варианте", test.num_questions],
    [
      left === null ? "Время" : "Осталось",
      left !== null
        ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
        : test.time_limit_seconds
          ? Math.floor(test.time_limit_seconds / 60) +
            " мин" +
            (test.time_limit_seconds % 60
              ? " " + (test.time_limit_seconds % 60) + " с"
              : "")
          : "Без ограничения",
    ],
    ["Максимум попыток", r.max_attempts ?? "Без ограничения"],
    ["Проходной балл", test.pass_threshold + "%"],
    [
      "Перемешивание",
      [
        r.shuffle_questions && "Вопросы",
        r.shuffle_options && "Варианты ответов",
      ]
        .filter(Boolean)
        .join(", ") || "Нет",
    ],
    ...(Object.keys(policies) as (keyof typeof policies)[]).map((key) => [
      policies[key],
      visibility[r[key]],
    ]),
    ...(
      [
        ["Открытие", r.opens_at],
        ["Закрытие", r.closes_at],
      ] as const
    ).flatMap(([label, date]) =>
      date
        ? [
            [
              label,
              new Date(date).toLocaleString("ru", { timeZoneName: "short" }),
            ],
          ]
        : [],
    ),
  ];
  return (
    <dl className="divide-y divide-base-border">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3"
        >
          <dt className="text-dark-gray">{label}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Result({ result }: { result: TestResultResponseDTO }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">
        Попытка №{result.attempt_number}
      </h2>
      <p className="text-3xl font-semibold">
        {result.score == null ? "Ожидает оценки" : result.score + "%"}
      </p>
      {result.passed != null && (
        <p>{result.passed ? "Тест пройден" : "Тест не пройден"}</p>
      )}
      {result.questions_results.some(
        (q) => q.is_correct == null || q.correct_option_ids == null,
      ) && (
        <p className="rounded-xl bg-base-gray p-3 text-sm">
          Часть разбора скрыта по правилам теста. Если показ отложен, откройте
          попытку снова после закрытия теста.
        </p>
      )}
      {result.questions_results.map((q, i) => {
        const labels = (ids: number[]) =>
          ids
            .map((id) => q.options.find((o) => o.id === id)?.content)
            .filter(Boolean)
            .join(", ");
        return (
          <article
            key={q.question_id}
            className="space-y-2 border-t border-base-border pt-4"
          >
            <h3 className="font-semibold">
              {i + 1}. {q.question_text}
            </h3>
            <p>
              Ваш ответ —{" "}
              {q.student_answer?.text ||
                labels(q.student_answer?.selected_option_ids ?? []) ||
                "Нет ответа"}
            </p>
            {q.is_correct != null && (
              <p>{q.is_correct ? "Верно" : "Неверно"}</p>
            )}
            {q.partial_score != null && (
              <p>Балл за вопрос — {q.partial_score}%</p>
            )}
            {!!q.correct_option_ids?.length && (
              <p>Правильный ответ — {labels(q.correct_option_ids)}</p>
            )}
            {q.hint_text && <p>Подсказка — {q.hint_text}</p>}
          </article>
        );
      })}
    </section>
  );
}
