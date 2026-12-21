import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Action, Results } from "./controls";
import {
  marks,
  field,
  panel,
  useList,
  when,
  type Attendance,
  type Lesson,
} from "./model";

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function LessonEditor({ lesson }: { lesson?: Lesson }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const initial = lesson ? localTime(new Date(lesson.starts_at)) : "";
  return (
    <Action
      title={lesson ? "Изменить занятие" : "Новое занятие"}
      label={lesson ? "Изменить" : undefined}
      subject={lesson && lesson.topic + " №" + lesson.id}
      primary={!lesson}
      path={lesson ? `sessions/${lesson.id}` : "sessions"}
      method={lesson ? "PATCH" : "POST"}
      payload={(data) => {
        const time = String(data.get("date"));
        return {
          ...(lesson?.topic === String(data.get("topic")).trim()
            ? {}
            : { topic: String(data.get("topic")).trim() }),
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
function Roster({ lesson }: { lesson: Lesson }) {
  const { id } = lesson;
  const subject = lesson.topic + " №" + id;
  const [page, go] = useState(1);
  const path = `sessions/${id}/attendance`;
  const query = useList<Attendance>(path, page);
  return (
    <Results query={query} go={go} empty="На занятии пока нет учеников">
      {(rows) => {
        const blank = rows.filter((r) => r.is_enrolled && !r.status);
        return (
          <div className="space-y-3 border-t border-base-border pt-4">
            <p className="text-sm">
              Отмечено на странице · {rows.filter((r) => r.status).length} из{" "}
              {rows.length}
            </p>
            {blank.length > 0 && (
              <Action
                title="Отметить оставшихся"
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
            {rows.map((r) => (
              <div
                key={r.student_id}
                className="flex flex-wrap items-center gap-2 rounded-xl bg-base-raised p-3"
              >
                <div className="mr-auto">
                  <p className="font-semibold">{r.student_name}</p>
                  <p className="text-sm text-dark-gray">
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
                        { student_id: r.student_id, status: data.get("mark") },
                      ],
                    })}
                  >
                    <p>{r.student_name}</p>
                    <label className="block">
                      Статус
                      <select
                        className={field}
                        name="mark"
                        defaultValue={r.status ?? "present"}
                      >
                        {Object.entries(marks).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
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
                      {r.student_name} · {marks[r.status]}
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
export function LessonCard({ lesson }: { lesson: Lesson }) {
  const [show, toggle] = useState(false);
  return (
    <article className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-dark-gray">
            {when(lesson.starts_at, lesson.timezone)} · {lesson.timezone}
          </p>
          <h2 className="text-lg font-semibold">{lesson.topic}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            aria-expanded={show}
            aria-label={"Посещаемость · " + lesson.topic + " №" + lesson.id}
            aria-controls={"roster-" + lesson.id}
            variant="secondary"
            onClick={() => toggle(!show)}
          >
            Посещаемость
          </Button>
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
      </div>
      <div id={"roster-" + lesson.id} hidden={!show}>
        {show && <Roster lesson={lesson} />}
      </div>
    </article>
  );
}
