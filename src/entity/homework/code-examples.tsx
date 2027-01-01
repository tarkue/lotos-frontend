import type { PublicCodeHomework } from "@/src/shared/api/dto/code-homework.dto";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "@/src/shared/ui/table";
import { RuntimeHelp } from "./runtime-help";

export function CodeExamples({ config }: { config: PublicCodeHomework }) {
  const { language, version, profile } = config.runtime;
  return (
    <div className="min-w-0 space-y-2">
      <p className="font-medium [overflow-wrap:anywhere]">
        {language} · {version} · {profile}
      </p>
      <RuntimeHelp runtime={config.runtime} />
      <Table
        aria-label="Открытые примеры"
        className="table-fixed text-left text-base"
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="text-left whitespace-normal">
              Ввод
            </TableHead>
            <TableHead scope="col" className="text-left whitespace-normal">
              Вывод
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-base-border font-mono">
          {config.public.map(({ stdin, stdout }, index) => (
            <TableRow className="align-top" key={index}>
              <TableCell className="whitespace-pre-wrap break-all p-3 text-left align-top">
                {stdin || "Пусто"}
              </TableCell>
              <TableCell className="whitespace-pre-wrap break-all p-3 text-left align-top">
                {stdout || "Пусто"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
