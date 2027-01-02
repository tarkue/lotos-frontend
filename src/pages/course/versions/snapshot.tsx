import { SnapshotColors } from "@/src/features/course-theme";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Course, TeacherCourseSidebar } from "@/src/widgets/course";
import { isMediaLesson, MaterialVideoViewer } from "@/src/entity/material";
import { CourseBackLink } from "../module-outline";
import { ModuleLayout } from "../module-layout";
import { LessonView } from "../lesson-view";
import { useWorkspace } from "./workspace";
import { Alert, ReleaseDialog } from "./history";
import { contentSchema, versionHistory } from "@/src/entity/course-version";
import { Button } from "@/src/shared/ui/button";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { downloadFile } from "@/src/shared/ui/private-file";
import { Tests } from "./editor";
import {
  panel,
  type EditTarget,
  action,
  type Content,
  type Material,
} from "./model";

type Archive = { user: number; course: number; id: number };

function Restore({ user, course, id }: Archive) {
  const w = useWorkspace(user, course, "archive");
  // The course picker loads the list for the selected archive.
  const history = useQuery({ ...versionHistory(user, course), enabled: false });
  const version = history.data?.find((v) => v.id === id);
  if (w.notice)
    return (
      <p role="status" className={panel}>
        {w.notice}
      </p>
    );
  if (!version || history.isError) return null;
  if (w.forbidden)
    return <Alert>Недостаточно прав для восстановления версии.</Alert>;
  return (
    <section className={panel}>
      {w.error && !w.dialog && <Alert>{w.error}</Alert>}
      {w.edit && <p>Перед восстановлением сохраните изменения в черновике.</p>}
      <Button
        className={action}
        variant="danger"
        disabled={w.locked}
        loading={w.busy}
        onClick={() => w.requestRestore(version)}
      >
        Восстановить версию {version.number}
      </Button>
      {w.dialog && <ReleaseDialog {...w.dialog} />}
    </section>
  );
}

export function Snapshot({
  admin,
  user,
  course,
  id,
  path,
}: Archive & {
  admin: boolean;
  path: string[];
}) {
  const snapshot = useQuery({
    queryKey: ["course-snapshot", user, course, id],
    queryFn: async () =>
      contentSchema.parse(
        await api.request({ url: "/courses/" + course + "/versions/" + id }),
      ),
    retry: false,
    gcTime: 0,
  });
  const { data, error } = snapshot;
  const denied =
    isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0);
  if (data && !error)
    return (
      <>
        <VersionView
          course={course}
          content={data}
          version={String(id)}
          path={path}
        />
        {admin && <Restore user={user} course={course} id={id} />}
      </>
    );
  return (
    <>
      {!denied && <TeacherCourseSidebar courseId={course} />}
      {error ? (
        <div className={panel}>
          <p role="alert">{getApiErrorMessage(error)}</p>
          {!denied && (
            <Button variant="secondary" onClick={() => snapshot.refetch()}>
              Повторить
            </Button>
          )}
        </div>
      ) : (
        <>
          <SnapshotColors course={course} version={String(id)} pending />
          <p role="status">Загрузка материалов…</p>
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

function SnapshotMaterial({
  item,
  archived,
  editing,
}: {
  item: Material;
  archived: boolean;
  editing: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-2 text-black empty:hidden">
      {item.type === "video" && item.file_ids?.[0] && (
        <MaterialVideoViewer fileId={item.file_ids[0]} />
      )}
      {item.type !== "text" && item.text_content && (
        <MarkdownContent content={item.text_content} />
      )}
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
            <time dateTime={task.deadline}>{deadlineLabel(task.deadline)}</time>
          </p>
        </div>
      ))}
      {!editing && <Tests material={item} archived={archived} />}
    </div>
  );
}

function key(item: { id?: number | null; position: number }) {
  return item.id ?? -item.position;
}
function routeKey(value: string) {
  return value.startsWith("p") ? -Number(value.slice(1)) : Number(value);
}
export function VersionView(
  props: React.ComponentProps<typeof VersionContent>,
) {
  return (
    <>
      <SnapshotColors
        course={props.course}
        version={props.version}
        theme={props.content.theme}
      />
      <VersionContent {...props} />
    </>
  );
}

function VersionContent({
  course,
  content,
  version,
  path,
  onEdit,
  editing,
}: {
  course: number;
  content: Content;
  version: string;
  path: string[];
  editing?: EditTarget;
  onEdit?: (target: EditTarget) => void;
}) {
  const modules = content.modules
    .filter((unit) => !path.length || key(unit) === routeKey(path[0]))
    .map((unit) => ({
      id: key(unit),
      course_id: course,
      title: unit.title,
      position: unit.position,
      materials: unit.materials
        .map((item) => ({
          id: key(item),
          module_id: key(unit),
          title: item.title,
          type: item.type,
          position: item.position,
          text_content: item.text_content,
          has_tests: !!item.tests?.length,
        }))
        .sort((a, b) => a.position - b.position),
    }))
    .sort((a, b) => a.position - b.position);
  const edit = (label: string, target: EditTarget) =>
    onEdit && (
      <Button
        className={action}
        variant="secondary"
        onClick={() => onEdit(target)}
      >
        {label}
      </Button>
    );
  const moduleAction = (unit: number) => edit("Изменить модуль", { unit });
  if (!path.length)
    return (
      <Course
        course={{
          id: course,
          title: content.title,
          description: content.description,
        }}
        version={version}
        modules={modules}
        action={edit("Изменить курс", {})}
        moduleAction={moduleAction}
      />
    );
  const [unit] = modules;
  const index = path[1]
    ? (unit?.materials.findIndex((a) => a.id === routeKey(path[1])) ?? -1)
    : 0;
  const current = unit?.materials[index];
  const item = content.modules
    .find((m) => key(m) === unit?.id)
    ?.materials.find((a) => key(a) === current?.id);
  if (!unit || !current || !item)
    return (
      <>
        <TeacherCourseSidebar courseId={course} title={content.title} />
        <p role="status">В этой версии нет такого материала.</p>
        <CourseBackLink
          className="text-primary-hover underline"
          href={"/catalog/courses/" + course}
          version={version}
        >
          Вернуться к курсу
        </CourseBackLink>
      </>
    );
  const mediaLesson = isMediaLesson(current);
  const details = (
    <SnapshotMaterial
      item={item}
      editing={
        editing?.unit === unit.position && editing.item === item.position
      }
      archived={!onEdit}
    />
  );
  return (
    <div className="w-full min-h-full">
      <ModuleLayout
        module={unit}
        currentMaterial={current}
        version={version}
        moduleAction={moduleAction(unit.position)}
      >
        <LessonView
          material={current}
          courseId={String(course)}
          version={version}
          media={mediaLesson ? details : undefined}
          bodyAction={mediaLesson ? undefined : details}
          actions={edit("Изменить материал", {
            unit: unit.position,
            item: item.position,
          })}
          prevMaterial={unit.materials[index - 1]}
          nextMaterial={unit.materials[index + 1]}
        />
      </ModuleLayout>
    </div>
  );
}
