import type { Job, Operation } from "./api";

const messages: Record<string, string> = {
  cache_missing: "Результат утрачен. Запустите обработку заново.",
  file_missing: "Файл больше недоступен.",
  file_integrity: "Контрольная сумма или размер файла не совпадают.",
  document_empty: "В документе нет читаемого текста.",
  invalid_document: "Не удалось прочитать документ.",
  invalid_media: "В файле нет поддерживаемой аудиодорожки.",
  summary_empty: "В расшифровке нет текста для конспекта.",
  summary_request_limit: "Исчерпан лимит запросов к ИИ.",
  unsupported_presentation:
    "В презентации есть внешнее или активное содержимое.",
  invalid_presentation: "Не удалось прочитать PPTX.",
  timeout: "Время обработки истекло.",
};
export function failure(job: Job) {
  if (job.status !== "failed") return;
  return (
    messages[job.error_code ?? ""] ??
    (job.error && /[а-яё]/i.test(job.error)
      ? job.error
      : "Не удалось обработать файл.")
  );
}

export function readyAction(kind: Operation, open: boolean) {
  if (kind === "inspect") return;
  if (kind === "presentation") return "Скачать PDF";
  return open ? "Свернуть" : "Открыть";
}
