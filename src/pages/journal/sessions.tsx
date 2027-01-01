import { EmptyRoster } from "./empty-roster";
import { lessonSchema, attendanceSchema, attendancePageSchema } from "./schema";
import { NativeDialog } from "@/src/shared/ui/modal";
import { ChevronDown, Ellipsis, X } from "lucide-react";
import { RadioField } from "@/src/shared/ui/radio";
import { useRef, useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Action, Results } from "./controls";
import {
  marks,
  dialogStyle,
  field,
  panel,
  useList,
  useOptions,
  type Student,
  lessonTime,
  studentLabel,
  type Attendance,
  type Lesson,
} from "./model";

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function LessonEditor({
  lesson,
  date,
}: {
  lesson?: Lesson;
  date?: string;
}) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const initial = lesson
    ? localTime(new Date(lesson.starts_at))
    : date
      ? date + "T09:00"
      : "";
  return (
    <Action
      title={lesson ? "Изменить занятие" : "Новое занятие"}
      label={lesson ? "Изменить" : undefined}
      subject={lesson && lesson.topic + " №" + lesson.id}
      primary={!lesson}
      path={lesson ? `sessions/${lesson.id}` : "sessions"}
      method={lesson ? "PATCH" : "POST"}
      payload={(data) => {
        const { topic, date: time } = lessonSchema.parse(
          Object.fromEntries(data),
        );
        return {
          ...(lesson?.topic === topic ? {} : { topic }),
          ...(lesson && initial === time
            ? {}
            : { starts_at: new Date(time).toISOString(), timezone: zone }),
        };
      }}
    >
      <Input
        name="topic"
        label="Тема"
        required
        pattern=".*\S.*"
        maxLength={255}
        defaultValue={lesson?.topic}
      />
      <label className="block">
        Начало · {zone}
        <input
          name="date"
          className={field}
          type="datetime-local"
          required
          defaultValue={initial}
          onChange={(e) => {
            const input = e.currentTarget;
            input.setCustomValidity(
              input.value && localTime(new Date(input.value)) !== input.value
                ? "Такого местного времени нет"
                : "",
            );
          }}
        />
      </label>
    </Action>
  );
}
function CheckRoster({ retry }: { retry: () => void }) {
  const students = useOptions<Student>("students");
  if (students.isPending) return <p role="status">Проверяем список учеников…</p>;
  if (students.isSuccess && !students.data.some((s) => s.is_enrolled))
    return <EmptyRoster />;
  return (
    <div className={panel}>
      <p role="alert">Не удалось получить полный список для отметки посещаемости.</p>
      <Button variant="secondary" onClick={() => {
        students.refetch();
        retry();
      }}>
        Повторить
      </Button>
    </div>
  );
}

function Roster({ lesson }: { lesson: Lesson }) {
  const summary = useRef<HTMLParagraphElement>(null);
  const { id } = lesson;
  const subject = lesson.topic + " №" + id;
  const [page, go] = useState(1);
  const path = `sessions/${id}/attendance`;
  const query = useList<Attendance>(path, page, {
    parse: attendancePageSchema.parse,
  });
  return (
    <Results
      query={query}
      go={go}
      empty={page > 1 ? "На этой странице нет записей" : <CheckRoster retry={query.refetch} />}
    >
      {(rows) => {
        const blank = rows.filter((r) => r.is_enrolled && !r.status);
        return (
          <div className="space-y-3 border-t border-base-border pt-4">
            {query.data?.total_pages === 1 && !rows.some((r) => r.is_enrolled) && (
              <CheckRoster retry={query.refetch} />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <p
                role="status"
                aria-atomic="true"
                tabIndex={-1}
                ref={summary}
                className="rounded focus-visible:outline-2 focus-visible:outline-primary-hover"
              >
                Отмечено на странице · {rows.filter((r) => r.status).length} из{" "}
                {rows.length}
              </p>
              {blank.length > 0 && (
                <Action
                  onSaved={() => summary.current?.focus()}
                  title={`Отметить оставшихся (${blank.length})`}
                  subject={subject}
                  method="PUT"
                  path={path}
                  payload={() => ({
                    entries: blank.map(({ student_id }) => ({
                      student_id,
                      status: "present",
                    })),
                  })}
                >
                  <p>
                    Отметить присутствующими всех без отметки на этой странице?
                    Учеников — {blank.length}.
                  </p>
                </Action>
              )}
            </div>
            {rows.map((r) => (
              <div
                key={r.student_id}
                className="flex flex-wrap items-center gap-2 border-t border-base-border py-2"
              >
                <div className="mr-auto min-w-0 leading-tight">
                  <p className="font-semibold">{studentLabel(r)}</p>
                  <p className="text-dark-gray">
                    {r.status ? marks[r.status] : "Без отметки"}
                    {!r.is_enrolled && " · Выбыл"}
                  </p>
                </div>
                {r.is_enrolled && (
                  <Action
                    title="Посещаемость ученика"
                    label={r.status ? "Изменить" : "Отметить"}
                    subject={
                      r.student_name + " №" + r.student_id + " · " + subject
                    }
                    path={path}
                    method="PUT"
                    payload={(data) => ({
                      entries: [
                        {
                          student_id: r.student_id,
                          status: attendanceSchema.parse(data.get("mark")),
                        },
                      ],
                    })}
                  >
                    <p>{studentLabel(r)}</p>
                    <fieldset className="[&>label]:min-h-11">
                      <legend>Статус</legend>
                      {Object.entries(marks).map(([value, label]) => (
                        <RadioField
                          field={label}
                          name="mark"
                          key={value}
                          value={value}
                          defaultChecked={value === (r.status ?? "present")}
                        />
                      ))}
                    </fieldset>
                  </Action>
                )}
                {r.status && (
                  <Action
                    title="Снять отметку?"
                    label="Снять"
                    subject={
                      r.student_name + " №" + r.student_id + " · " + subject
                    }
                    danger
                    path={path + "/" + r.student_id}
                    method="DELETE"
                  >
                    <p>
                      {studentLabel(r)} · {marks[r.status]}
                    </p>
                  </Action>
                )}
              </div>
            ))}
          </div>
        );
      }}
    </Results>
  );
}
export function LessonCard({ lesson, onGrades }: {
  lesson: Lesson;
  onGrades: () => void;
}) {
  const actions = useRef<HTMLDialogElement>(null);
  const [show, toggle] = useState(false);
  const attendanceLabel = show ? "Скрыть посещаемость" : "Отметить посещаемость";
  return (
    <article className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-dark-gray">{lessonTime(lesson)}</p>
          <h2 className="text-lg font-semibold">{lesson.topic}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            className="max-w-full px-3 h-auto min-h-11 whitespace-normal"
            aria-expanded={show}
            aria-label={attendanceLabel + " · " + lesson.topic + " №" + lesson.id}
            aria-controls={"roster-" + lesson.id}
            variant="secondary"
            onClick={() => toggle(!show)}
          >
            {attendanceLabel}
            <ChevronDown
              size={18}
              className={show ? "rotate-180" : ""}
              aria-hidden
            />
          </Button>
          <Button
            variant="secondary"
            aria-label={"Оценки занятия · " + lesson.topic + " №" + lesson.id}
            onClick={onGrades}
          >
            Оценки занятия
          </Button>
          <Button
            aria-label={"Действия занятия · " + lesson.topic + " №" + lesson.id}
            size="small"
            className="min-w-11"
            variant="secondary"
            onClick={() => actions.current?.showModal()}
          >
            <Ellipsis size={18} />
          </Button>
          <NativeDialog
            onBackdrop={() => actions.current?.close()}
            ref={actions}
            aria-label="Действия занятия"
            className={dialogStyle + " max-w-sm space-y-3 wrap-anywhere"}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold">{lesson.topic}</h3>
                <p className="text-dark-gray">{lessonTime(lesson)}</p>
              </div>
              <Button
                size="small"
                variant="ghost"
                aria-label="Закрыть"
                className="shrink-0"
                onClick={() => actions.current?.close()}
              >
                <X size={20} aria-hidden />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 [&>button]:flex-auto">
              <LessonEditor lesson={lesson} />
              <Action
                title="Удалить занятие?"
                label="Удалить"
                subject={lesson.topic + " №" + lesson.id}
                path={"sessions/" + lesson.id}
                method="DELETE"
                danger
              >
                <p>{lesson.topic} · Отметки останутся в истории.</p>
              </Action>
            </div>
          </NativeDialog>
        </div>
      </div>
      <div id={"roster-" + lesson.id} hidden={!show}>
        {show && <Roster lesson={lesson} />}
      </div>
    </article>
  );
}
