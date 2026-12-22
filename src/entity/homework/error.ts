import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/src/shared/api/base/error";
export function codeError(error: unknown) {
  if (isAxiosError(error) && error.response?.status === 422)
    return "Проверьте поля задания и размер кода (до 32 768 символов и 64 КиБ).";
  return getApiErrorMessage(error);
}
