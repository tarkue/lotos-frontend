import { gradeSchema } from "./schema";
import { Select } from "@/src/shared/ui/select";
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from "@/src/shared/ui/table";
import { useContext, useId, type ComponentProps } from "react";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { Button } from "@/src/shared/ui/button";
import { Action, Results, MarkDirty } from "./controls";
import {
  useList,
  useOptions,
  panel,
  lessonTime,
  studentLabel,
  type Grade,
  type Student,
  type Lesson,
} from "./model";

const selection = {
  className:
    "[&_[role=option]]:min-h-11 [&_[role=option]]:flex [&_[role=option]]:items-center",
  screenReaderStatus: ({ count }) => "Найдено вариантов — " + count,
  ariaLiveMessages: {
    guidance: ({ context }) =>
      context === "menu"
        ? "Стрелками выберите вариант, Enter для подтверждения, Escape для закрытия."
        : "Введите текст для поиска или нажмите стрелку вниз.",
    onChange: ({ label }) => (label ? "Выбрано — " + label : ""),
    onFocus: ({ label, isSelected }) => label + (isSelected ? ", выбран" : ""),
    onFilter: ({ resultsMessage }) => resultsMessage,
  },
} satisfies ComponentProps<typeof Select>;
export function GradeFields({
  grade,
  students,
  lessons,
}: {
  grade?: Grade;
  students: Student[];
  lessons: Lesson[];
}) {
  const id = useId();
  const markDirty = useContext(MarkDirty);
  const pupil = students.find((s) => s.student_id === grade?.student_id);
  const lessonsList = lessons.map((l) => ({
    value: String(l.id),
    label: lessonTime(l) + " · " + l.topic,
  }));
  const none = { value: "", label: "Без занятия" };
  const selected = grade?.session_id
    ? (lessonsList.find((o) => o.value === String(grade.session_id)) ?? {
        value: String(grade.session_id),
        label: "Архив · №" + grade.session_id,
      })
    : none;
  return (
    <>
      {grade ? (
        <p>{pupil ? studentLabel(pupil) : "Ученик №" + grade.student_id}</p>
      ) : (
        <div>
          <label htmlFor={id + "student"}>Ученик</label>
          <Select
            {...selection}
            onChange={markDirty}
            inputId={id + "student"}
            name="student"
            required
            placeholder="Выберите ученика"
            noOptionsMessage={() => "Ученик не найден"}
            options={students.map((s) => ({
              value: String(s.student_id),
              label: studentLabel(s),
            }))}
          />
        </div>
      )}
      <div>
        <label htmlFor={id + "lesson"}>Занятие</label>
        <Select
          {...selection}
          onChange={markDirty}
          inputId={id + "lesson"}
          name="lesson"
          noOptionsMessage={() => "Занятие не найдено"}
          defaultValue={selected}
          options={[none, ...lessonsList]}
        />
      </div>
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
        const {
          student,
          lesson: session_id,
          score: value,
          comment,
        } = gradeSchema.parse({
          ...Object.fromEntries(data),
          student: grade?.student_id ?? data.get("student"),
        });
        return {
          ...(!grade ? { student_id: student } : {}),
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
    students.data.map((s) => [s.student_id, studentLabel(s)]),
  );
  const topics = new Map(
    lessons.data.map((l) => [l.id, l.topic + " · " + lessonTime(l)]),
  );
  return (
    <>
      {(students.isRefetchError || lessons.isRefetchError) && (
        <p role="alert">Не удалось обновить список учеников или занятий.</p>
      )}
      {query.data &&
        (students.data.length ? (
          <div>
            <GradeEditor {...options} />
          </div>
        ) : (
          <p>В курсе нет учеников.</p>
        ))}
      <Results query={query} go={go} empty="Оценок пока нет">
        {(rows) => (
          <Table
            aria-label="Оценки учеников"
            className="table-fixed [&_td]:text-black [&_td]:text-base [&_td]:leading-6 [overflow-wrap:anywhere]"
          >
            <TableHeader className="max-md:sr-only">
              <TableRow>
                {["Ученик", "Баллы", "Занятие и комментарий", "Действия"].map(
                  (h) => (
                    <TableHead
                      key={h}
                      scope="col"
                      className="text-left whitespace-normal text-black text-base leading-6"
                    >
                      {h}
                    </TableHead>
                  ),
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((g) => {
                const studentName =
                  names.get(g.student_id) ?? "Ученик №" + g.student_id;
                return (
                  <TableRow
                    key={g.id}
                    className="max-md:grid max-md:p-3 [&>td]:whitespace-normal [&>td]:text-left [&>td]:py-1 md:[&>td]:p-3"
                  >
                    <TableCell>
                      <h2 className="font-semibold">{studentName}</h2>
                    </TableCell>
                    <TableCell>
                      <strong className="rounded-lg bg-primary-subtitle px-3 py-2 text-primary-hover">
                        {g.value} из 100
                      </strong>
                    </TableCell>
                    <TableCell>
                      <p className="text-dark-gray">
                        {g.session_id
                          ? (topics.get(g.session_id) ??
                            "Занятие №" + g.session_id)
                          : "Без занятия"}
                      </p>
                      {g.comment && (
                        <p className="whitespace-pre-wrap">{g.comment}</p>
                      )}
                    </TableCell>
                    <TableCell>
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
                            {studentName} · {g.value} из 100
                          </p>
                        </Action>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Results>
    </>
  );
}
