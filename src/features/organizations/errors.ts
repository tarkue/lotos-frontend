import { problem } from "./api";
import type { Operation } from "./session";

export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
    readonly conflict = false,
  ) {
    super(message);
  }
}
export function messageFor(
  error: unknown,
  operation: Operation,
  data: FormData,
) {
  if (error instanceof FieldError) return error;
  const { kind, message } = problem(error);
  if (operation === "member" && kind === "account")
    return new FieldError(
      "id",
      message + " Проверьте ID " + data.get("id") + ".",
    );
  if (
    (operation === "domain" || operation === "create") &&
    (kind === "invalid" || kind === "domain")
  )
    return new FieldError(
      "hostname",
      kind === "domain"
        ? message
        : "Проверьте домен. Укажите имя без протокола, пути и пустых частей.",
    );
  if (operation === "subscription" && kind === "invalid")
    return new FieldError("", "Проверьте тариф и срок подписки.");
  return new FieldError(
    "",
    message,
    operation === "subscription" && kind === "conflict",
  );
}
