import { isAxiosError } from "axios";

export function codeError(error: unknown) {
  if (isAxiosError(error) && typeof error.response?.data?.detail === "string")
    return error.response.data.detail;
  if (isAxiosError(error) && error.response?.status === 422)
    return "Проверьте поля задания и размер кода (до 32 768 символов и 64 КиБ).";
  return "Не удалось выполнить запрос. Проверьте подключение и попробуйте снова.";
}
