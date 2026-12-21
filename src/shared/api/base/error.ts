import axios from "axios";

export function getApiErrorMessage(
  error: unknown,
  fallback = "Не удалось выполнить запрос. Попробуйте ещё раз.",
) {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return fallback;
  if (!error.response)
    return "Проверьте подключение к сети и попробуйте ещё раз.";
  const { status, data } = error.response;
  if (status === 401) return "Сессия истекла. Войдите снова.";
  if (status === 403) return "Недостаточно прав для этого действия.";
  if (status === 429) return "Слишком много запросов. Попробуйте позже.";
  if (status >= 500) return "Сервис временно недоступен. Попробуйте позже.";
  if (Array.isArray(data?.detail)) return "Проверьте введённые данные.";
  return typeof data?.detail === "string" && /[а-яё]/i.test(data.detail)
    ? data.detail
    : fallback;
}
