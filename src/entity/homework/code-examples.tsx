import { PublicCodeHomework } from "@/src/shared/api/dto/code-homework.dto";
import { RuntimeHelp } from "./runtime-help";
export function CodeExamples({ config }: { config: PublicCodeHomework }) {
  const { language, version, profile } = config.runtime;
  return (
    <div className="min-w-0 space-y-2">
      <p className="break-all font-medium">
        {language} · {version} · {profile}
      </p>
      <RuntimeHelp runtime={config.runtime} />
      <ol
        aria-label="Открытые примеры"
        className="divide-y divide-base-border rounded-xl border border-base-border"
      >
        {config.public.map((example, index) => (
          <li key={index} className="p-3">
            <dl className="grid grid-cols-2 gap-3">
              {[example.stdin, example.stdout].map((value, j) => (
                <div key={j} className="min-w-0">
                  <dt className="text-sm font-medium">
                    {j === 0 ? "Ввод" : "Ожидаемый вывод"}
                  </dt>
                  <dd className="whitespace-pre-wrap break-all font-mono text-sm">
                    {value || "Пусто"}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
    </div>
  );
}
