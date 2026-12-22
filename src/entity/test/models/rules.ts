import type { AttemptRules } from "@/src/shared/api/dto/attempt-rules";
export const defaults: AttemptRules = {
  sample_size: null,
  max_attempts: null,
  shuffle_questions: false,
  shuffle_options: false,
  opens_at: null,
  closes_at: null,
  correct_answers: "feedback_only",
  mistakes: "immediate",
  hints: "immediate",
};
export const visibility = {
  immediate: "Сразу",
  feedback_only: "Только в отзыве",
  after_finish: "После попытки",
  after_close: "После закрытия теста",
  never: "Никогда",
};
export const policies = {
  correct_answers: "Правильные ответы",
  hints: "Подсказки",
  mistakes: "Ошибки",
} as const;
export function validateRules(r: AttemptRules, total: number) {
  if (
    r.sample_size !== null &&
    (!Number.isInteger(r.sample_size) ||
      r.sample_size < 1 ||
      r.sample_size > Math.min(500, total))
  )
    return {
      field: "sample_size",
      message:
        total === 1
          ? "В тесте один вопрос. Укажите 1 или оставьте поле пустым."
          : "Вопросов в варианте должно быть от 1 до " +
            Math.min(500, total) +
            ".",
    };
  if (
    r.max_attempts !== null &&
    (!Number.isInteger(r.max_attempts) ||
      r.max_attempts < 1 ||
      r.max_attempts > 1000)
  )
    return { field: "max_attempts", message: "Укажите от 1 до 1000 попыток." };
  if (
    r.opens_at &&
    r.closes_at &&
    Date.parse(r.opens_at) >= Date.parse(r.closes_at)
  )
    return {
      field: "closes_at",
      message: "Закрытие должно быть позже открытия.",
    };
  if (
    !r.closes_at &&
    [r.hints, r.mistakes, r.correct_answers].includes("after_close")
  )
    return {
      field: "closes_at",
      message: "Укажите дату закрытия для отложенного показа.",
    };
}
export function localTime(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
