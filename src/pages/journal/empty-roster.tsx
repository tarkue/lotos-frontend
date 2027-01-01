import Link from "next/link";
import { buttonVariants } from "@/src/shared/ui/button";
import { panel, useJournal } from "./model";

export function EmptyRoster() {
  const { course } = useJournal();
  return (
    <div className={panel}>
      <h3 className="font-semibold">На курсе пока нет зачисленных учеников</h3>
      <p className="max-w-prose">
        Попросите учеников нажать «Записаться» на странице курса. Одобрите
        заявки в разделе «Заявки на курс» в настройках. После этого можно
        отмечать посещаемость и ставить оценки.
      </p>
      <Link
        href={`/catalog/courses/${course}/settings/about`}
        prefetch={false}
        className={buttonVariants({
          variant: "secondary",
          className: "w-fit max-w-full h-auto min-h-11 px-3 whitespace-normal",
        })}
      >
        Открыть настройки курса
      </Link>
    </div>
  );
}
