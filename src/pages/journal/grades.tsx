import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { Button } from "@/src/shared/ui/button";
import { Action, Results } from "./controls";
import {
  useList,
  useOptions,
  field,
  panel,
  when,
  type Grade,
  type Student,
  type Lesson,
} from "./model";

function GradeFields({
  grade,
  students,
  lessons,
}: {
  grade?: Grade;
  students: Student[];
  lessons: Lesson[];
}) {
  return (
    <>
      {grade ? (
        <p>
          {students.find((s) => s.student_id === grade.student_id)
            ?.student_name ?? "Ученик №" + grade.student_id}
        </p>
      ) : (
        <label className="block">
          Ученик
          <select required name="student" defaultValue="" className={field}>
            <option value="" disabled>
              Выберите ученика
            </option>
            {students.map((s) => (
              <option key={s.student_id} value={s.student_id}>
                {s.student_name} · №{s.student_id}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        Занятие
        <select
          name="lesson"
          className={field}
          defaultValue={grade?.session_id ?? ""}
        >
          <option value="">Без занятия</option>
          {grade?.session_id &&
            !lessons.some((l) => l.id === grade.session_id) && (
              <option value={grade.session_id}>
                Архив · №{grade.session_id}
              </option>
            )}
          {lessons.map((l) => (
            <option value={l.id} key={l.id}>
              {when(l.starts_at, l.timezone)} · {l.topic}
            </option>
          ))}
        </select>
      </label>
      <Input
        name="score"
        type="number"
        label="Баллы (0–100)"
        min={0}
        max={100}
        required
        defaultValue={grade?.value}
      />
      <TextArea
        name="comment"
        label="Комментарий"
        maxLength={2000}
        defaultValue={grade?.comment ?? ""}
      />
    </>
  );
}
function GradeEditor(props: Parameters<typeof GradeFields>[0]) {
  const { grade } = props;
  return (
    <Action
      title={grade ? "Изменить оценку" : "Новая оценка"}
      label={grade ? "Изменить" : undefined}
      subject={grade && "оценка №" + grade.id}
      primary={!grade}
      method={grade ? "PATCH" : "POST"}
      path={grade ? "grades/" + grade.id : "grades"}
      payload={(data) => {
        const session_id = Number(data.get("lesson")) || null;
        const value = Number(data.get("score"));
        const comment = String(data.get("comment")).trim() || null;
        return {
          ...(!grade ? { student_id: Number(data.get("student")) } : {}),
          ...(session_id === grade?.session_id ? {} : { session_id }),
          ...(value === grade?.value ? {} : { value }),
          ...(comment === grade?.comment ? {} : { comment }),
        };
      }}
    >
      <GradeFields {...props} />
    </Action>
  );
}
export function Grades({
  page,
  go,
}: {
  page: number;
  go: (p: number) => void;
}) {
  const query = useList<Grade>("grades", page);
  const students = useOptions<Student>("students"),
    lessons = useOptions<Lesson>("sessions");
  if (students.isLoadingError || lessons.isLoadingError)
    return (
      <div className={panel}>
        <p role="alert">Не удалось загрузить список учеников или занятий.</p>
        <Button
          onClick={() => {
            students.refetch();
            lessons.refetch();
          }}
        >
          Повторить
        </Button>
      </div>
    );
  if (!students.data || !lessons.data) return <p role="status">Загрузка…</p>;
  const options = { students: students.data, lessons: lessons.data };
  const names = new Map(
    students.data.map((s) => [s.student_id, s.student_name]),
  );
  const topics = new Map(lessons.data.map((l) => [l.id, l.topic]));
  return (
    <>
      {(students.isRefetchError || lessons.isRefetchError) && (
        <p role="alert">Не удалось обновить список учеников или занятий.</p>
      )}
      {query.data &&
        (students.data.length ? (
          <GradeEditor {...options} />
        ) : (
          <p>В курсе нет учеников.</p>
        ))}
      <Results query={query} go={go} empty="Оценок пока нет">
        {(rows) =>
          rows.map((g) => (
            <article key={g.id} className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                  {names.get(g.student_id) ?? "Ученик №" + g.student_id}
                </h2>
                <strong className="rounded-lg bg-primary-subtitle px-3 py-2 text-primary-hover">
                  {g.value} из 100
                </strong>
              </div>
              <p className="text-sm text-dark-gray">
                {g.session_id
                  ? (topics.get(g.session_id) ?? "Занятие №" + g.session_id)
                  : "Без занятия"}
              </p>
              {g.comment && <p className="whitespace-pre-wrap">{g.comment}</p>}
              <div className="flex flex-wrap gap-2">
                <GradeEditor grade={g} {...options} />
                <Action
                  title="Удалить оценку?"
                  label="Удалить"
                  subject={"оценка №" + g.id}
                  method="DELETE"
                  path={"grades/" + g.id}
                  danger
                >
                  <p>
                    {names.get(g.student_id) ?? "Ученик №" + g.student_id} ·{" "}
                    {g.value} из 100
                  </p>
                </Action>
              </div>
            </article>
          ))
        }
      </Results>
    </>
  );
}
