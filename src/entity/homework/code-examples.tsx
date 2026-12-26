import type { PublicCodeHomework } from "@/src/shared/api/dto/code-homework.dto";
import { RuntimeHelp } from "./runtime-help";

export function CodeExamples({ config }: { config: PublicCodeHomework }) {
  const { language, version, profile } = config.runtime;
  return (
    <div className="min-w-0 space-y-2">
      <p className="font-medium [overflow-wrap:anywhere]">
        {language} · {version} · {profile}
      </p>
      <RuntimeHelp runtime={config.runtime} />
      <div className="rounded-xl border border-base-border p-3">
        <table
          aria-label="Открытые примеры"
          className="w-full table-fixed text-left text-sm"
        >
          <thead>
            <tr>
              <th scope="col" className="font-medium">
                Ввод
              </th>
              <th scope="col" className="font-medium">
                Вывод
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-border font-mono">
            {config.public.map(({ stdin, stdout }, index) => (
              <tr className="align-top" key={index}>
                <td className="whitespace-pre-wrap break-all py-1 pr-2">
                  {stdin || "Пусто"}
                </td>
                <td className="whitespace-pre-wrap break-all py-1">
                  {stdout || "Пусто"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
