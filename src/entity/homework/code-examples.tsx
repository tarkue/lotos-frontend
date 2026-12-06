import { PublicCodeHomework } from "@/src/shared/api/dto/code-homework.dto";
import { RuntimeHelp } from "./runtime-help";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/shared/ui/table";

export function CodeExamples({ config }: { config: PublicCodeHomework }) {
  const { language, version, profile } = config.runtime;
  return (
    <div className="min-w-0 space-y-2">
      <p className="break-words font-medium">
        {language} · {version} · {profile}
      </p>
      <RuntimeHelp runtime={config.runtime} />
      <Table className="table-fixed">
        <caption className="sr-only">Открытые примеры</caption>
        <TableHeader>
          <TableRow>
            <TableHead className="whitespace-normal p-2">Ввод</TableHead>
            <TableHead className="whitespace-normal p-2">
              Ожидаемый вывод
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {config.public.map((example, i) => (
            <TableRow key={i}>
              {[example.stdin, example.stdout].map((s, j) => (
                <TableCell key={j} className="p-2 text-left">
                  <pre className="whitespace-pre-wrap break-all text-sm">
                    {s || "Пусто"}
                  </pre>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
