import type { Runtime } from "@/src/shared/api/dto/code-homework.dto";

export function RuntimeHelp({ runtime }: { runtime: Runtime }) {
  if (
    runtime.profile === "quickjs-stdio" ||
    runtime.profile === "quickjs-strict-stdio"
  )
    return (
      <p className="text-sm">
        Читайте строки через readline(), выводите ответ через print() или
        console.log().{" "}
        {runtime.profile === "quickjs-strict-stdio" &&
          "Включён строгий режим JavaScript."}
      </p>
    );
  if (runtime.profile === "lua-stdio")
    return (
      <p className="text-sm">
        Читайте строки через io.read(), выводите ответ через print(). Доступны
        math, string и table.
      </p>
    );
  return null;
}
