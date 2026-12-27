import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/src/shared/api";
import type { TestForStudentDTO } from "@/src/shared/api/exports";
import { reviewConditions, type ReviewConditions } from "./review";

export function formatDate(date: string, exact = false) {
  return new Date(date).toLocaleString("ru", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: exact ? "2-digit" : undefined,
    timeZoneName: "short",
  });
}

export function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function examError(error: unknown) {
  const detail = isAxiosError(error) ? error.response?.data?.detail : null;
  if (typeof detail === "string") {
    if (
      [
        "Тест ещё не открыт",
        "Приём ответов завершён",
        "Попытки исчерпаны",
      ].includes(detail)
    )
      return detail;
    const prefix = "You are blocked from taking this test until ";
    if (detail.startsWith(prefix)) {
      const date = detail.slice(prefix.length).replace(" ", "T");
      return Number.isNaN(Date.parse(date))
        ? "Сделайте перерыв перед следующей попыткой."
        : "Следующая попытка доступна с " + formatDate(date) + ".";
    }
    if (detail.startsWith("You have an active test attempt"))
      return "Попытка уже начата. Обновите условия, чтобы продолжить.";
  }
  return getApiErrorMessage(error);
}

// API 8019c9e scores only choice questions. Never replace the server's score.
export function textWarning(test: TestForStudentDTO) {
  return reviewWarning(reviewConditions(test));
}

export function reviewWarning({ total, texts, threshold }: ReviewConditions) {
  if (!texts) return null;
  // Python round uses ties to even.
  const scaled = ((total - texts) * 100) / total;
  const limit =
    scaled % 1 === 0.5 && Math.floor(scaled) % 2 === 0
      ? Math.floor(scaled)
      : Math.round(scaled);
  return (
    "За текстовый ответ баллы пока не начисляются." +
    (limit < threshold
      ? " В этом варианте максимум " +
        limit +
        "% при пороге " +
        threshold +
        "%. Получить зачёт нельзя."
      : "")
  );
}
