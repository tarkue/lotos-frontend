import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { downloadFile } from "@/src/shared/ui/private-file";
import { Tests } from "./editor";
import { panel, type Content, type Material } from "./model";

export function Snapshot({
  user,
  course,
  id,
}: {
  user: number;
  course: number;
  id: number;
}) {
  const snapshot = useQuery({
    queryKey: ["course-snapshot", user, course, id],
    queryFn: () =>
      api.request<Content>({ url: "/courses/" + course + "/versions/" + id }),
    retry: false,
    gcTime: 0,
  });
  const { data, error } = snapshot;
  const denied =
    isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0);
  return (
    <>
      {!denied && (
        <TeacherCourseSidebar courseId={course} title={data?.title} />
      )}
      {error ? (
        <div className={panel}>
          <p role="alert">{getApiErrorMessage(error)}</p>
          {!denied && (
            <Button variant="secondary" onClick={() => snapshot.refetch()}>
              Повторить
            </Button>
          )}
        </div>
      ) : !data ? (
        <p role="status">Загрузка материалов…</p>
      ) : (
        <>
          <Typography.Heading>{data.title}</Typography.Heading>
          {data.description && <p>{data.description}</p>}
          {data.modules.map((module) => (
            <section key={module.position} className={panel}>
              <Typography.Title component="h2">{module.title}</Typography.Title>
              {module.materials.map((item) => (
                <SnapshotMaterial key={item.position} item={item} />
              ))}
            </section>
          ))}
        </>
      )}
    </>
  );
}

function deadlineLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = date.toLocaleDateString("ru-RU", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return day;
  return (
    day +
    ", " +
    date.toLocaleTimeString("ru-RU", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
    }) +
    " UTC"
  );
}

function SnapshotMaterial({ item }: { item: Material }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="border-t border-base-border"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer py-2 font-semibold">
        {item.title}
      </summary>
      {open && (
        <div className="grid min-w-0 gap-2 pb-2">
          {item.text_content && <MarkdownContent content={item.text_content} />}
          {item.transcript && (
            <p className="whitespace-pre-wrap">{item.transcript}</p>
          )}
          {item.content_url && /^https?:\/\//i.test(item.content_url) && (
            <a
              href={item.content_url}
              target="_blank"
              rel="noreferrer"
              className="text-primary-hover underline"
            >
              Открыть материал
            </a>
          )}
          {item.file_ids?.map((file, index) => (
            <Button
              key={file}
              size="small"
              variant="secondary"
              className="justify-self-start"
              onClick={() =>
                downloadFile({ id: file, original_filename: "file-" + file })
              }
            >
              Скачать файл {index + 1}
            </Button>
          ))}
          {item.homework?.map((task, i) => (
            <div key={i}>
              <p>Задание · {task.description}</p>
              <p className="text-dark-gray">
                Сдать до{" "}
                <time dateTime={task.deadline}>
                  {deadlineLabel(task.deadline)}
                </time>
              </p>
            </div>
          ))}
          <Tests material={item} archived />
        </div>
      )}
    </details>
  );
}
