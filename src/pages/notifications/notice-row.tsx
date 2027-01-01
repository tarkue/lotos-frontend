import { Link } from "@/src/shared/ui/link";
import { z } from "zod";
import type { Notice } from "@/src/entity/notice";
import { Button } from "@/src/shared/ui/button";
const format = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{format.format(new Date(value))}</time>;
}

export function NoticeRow({
  item,
  busy,
  onRead,
}: {
  item: Notice;
  busy: boolean;
  onRead: () => void;
}) {
  const title =
    item.course_title?.trim() ||
    (item.course_id ? "Курс №" + item.course_id : "Общее объявление");
  const postLink = "/feed/" + item.entity_id;
  const canOpen =
    item.kind === "new_post" &&
    z.int().positive().safeParse(item.entity_id).success &&
    (item.link == null || item.link === postLink);
  return (
    <li
      tabIndex={-1}
      data-notice-id={item.id}
      className="scroll-mt-24 p-4 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6"
    >
      <div className="min-w-0 max-w-prose">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-dark-gray">
          {!item.read_at && (
            <span className="flex items-center gap-2 font-semibold text-primary">
              <span className="size-2 rounded-full bg-primary" />
              Новое
            </span>
          )}
          <Timestamp value={item.created_at} />
        </div>
        <h2 className="mt-2 text-lg font-semibold [overflow-wrap:anywhere]">
          {title}
        </h2>
        <p className="mt-1 [overflow-wrap:anywhere]">{item.message}</p>
        {canOpen && (
          <Link
            href={postLink}
            className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary-hover"
          >
            Открыть объявление<span className="sr-only"> {item.message}</span>
          </Link>
        )}
        {item.due_at && (
          <p className="mt-2 text-sm font-semibold">
            {item.kind === "session_reminder" ? "Начало" : "Срок сдачи"} ·{" "}
            <Timestamp value={item.due_at} />
          </p>
        )}
      </div>
      {!item.read_at && (
        <Button
          variant="muted"
          className="mt-3 shrink-0 sm:mt-0"
          aria-disabled={busy}
          onClick={onRead}
          aria-label={"Прочитать: " + title}
        >
          Прочитать
        </Button>
      )}
    </li>
  );
}
