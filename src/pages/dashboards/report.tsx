import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import Link from "next/link";
import type { ReactNode } from "react";
import type {
  AcademicDashboard,
  Bucket,
  CourseStats,
  StudentDashboard,
  TeacherDashboard,
  OrganizationDashboard,
  Task,
  Work,
} from "./types";

export const selectStyle =
  "min-h-11 min-w-0 w-full rounded-lg border border-base-border bg-white px-3 text-base text-slate-900! hover:border-primary focus:ring-2 focus:ring-primary focus:ring-offset-2";
const panel =
  "min-w-0 rounded-2xl border border-base-border bg-white p-4 sm:p-5";
const percent = (v: number | null) =>
  v === null ? "—" : v.toLocaleString("ru") + "%";
const date = (value: string, zone: string) =>
  new Date(value).toLocaleString("ru", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  });
function Metrics({ items }: { items: Record<string, ReactNode> }) {
  const entries = Object.entries(items);
  const columns =
    entries.length === 5
      ? "lg:grid-cols-5"
      : entries.length === 4
        ? "lg:grid-cols-4"
        : "lg:grid-cols-3";
  return (
    <div className="@container">
      <dl
        className={`grid grid-cols-1 @[340px]:grid-cols-2 gap-3 md:grid-cols-3 ${columns}`}
      >
        {entries.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl bg-base-raised p-3 sm:p-4 @[340px]:last:odd:col-span-full md:last:odd:col-span-1"
          >
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {value ?? "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
function List({
  title,
  rows,
  total = rows.length,
  limit,
}: {
  title: string;
  rows: ReactNode[];
  total?: number;
  limit?: number;
}) {
  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold">
        {title} · {limit && rows.length === limit ? "показано " + limit : total}
      </h2>
      {total > rows.length && (
        <p>
          Показано {rows.length} из {total}
        </p>
      )}
      {rows.length ? (
        <ul
          aria-label={title}
          className="focus:ring-2 focus:ring-primary focus:ring-offset-2 mt-2 max-h-80 divide-y divide-base-border overflow-auto"
        >
          {rows.map((row, i) => (
            <li key={i} className="py-3">
              {row}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-slate-600">Список пуст</p>
      )}
    </section>
  );
}
function Courses({
  courses,
  title,
}: {
  courses: CourseStats[];
  title: string;
}) {
  return (
    <List
      title={title}
      rows={courses.map((c) => (
        <>
          <strong>{c.title}</strong>
          <p>
            Материалы {c.completed_materials} из {c.assigned_materials} ·
            Прогресс {percent(c.progress_percent)} · Оценка{" "}
            {c.average_grade ?? "—"} · Посещаемость{" "}
            {percent(c.attendance_percent)}
          </p>
          <p>
            Завершили {c.finished} из {c.enrolled} ·{" "}
            {percent(c.completion_percent)}
          </p>
        </>
      ))}
    />
  );
}
const grid = "grid min-w-0 gap-4 md:grid-cols-2";
function Student({ data: d }: { data: StudentDashboard }) {
  const task = (t: Task) => (
    <>
      <strong>{t.title}</strong>
      <p>
        {t.kind === "test" ? "Тест" : "Домашняя работа"} ·{" "}
        {t.due_at ? date(t.due_at, d.timezone) : "Без срока"}
      </p>
      {t.revision_required && <p>Нужна доработка</p>}
      {t.exhausted && <p>Попытки исчерпаны</p>}
      <Link
        className="block py-2 text-primary underline"
        href={formatEndpoint(Endpoint.COURSE, [t.course_id])}
      >
        {courseName(d, t.course_id)}
      </Link>
    </>
  );
  return (
    <div className={grid}>
      <List title="Долги" rows={d.debts.map(task)} />
      <List limit={20} title="Ближайшие сроки" rows={d.deadlines.map(task)} />
      <List
        limit={20}
        title="Ближайшие занятия"
        rows={d.upcoming_sessions.map((s) => (
          <>
            <strong>{s.topic}</strong>
            <p>
              {date(s.starts_at, s.timezone)} · {s.timezone}
            </p>
            {courseName(d, s.course_id)}
          </>
        ))}
      />
      <List
        title="Темы"
        rows={d.topics.map((t) => (
          <>
            <strong>{t.title}</strong>
            <p>
              {t.level === "strong" ? "Сильная тема" : "Стоит повторить"} ·
              Лучшие результаты в среднем {percent(t.best_score_average)} ·
              Тестов {t.tests}
            </p>
            {courseName(d, t.course_id)}
          </>
        ))}
      />
    </div>
  );
}
function courseName(d: AcademicDashboard, id: number) {
  return d.courses.find((c) => c.course_id === id)?.title ?? "Курс №" + id;
}
function Teacher({ data: d }: { data: TeacherDashboard }) {
  const work = (w: Work) => (
    <>
      <strong>{w.title}</strong>
      <p>
        {w.full_name} · {courseName(d, w.course_id)}
      </p>
      Срок {date(w.deadline, d.timezone)}
      {w.submitted_at && <p>Сдано {date(w.submitted_at, d.timezone)}</p>}
    </>
  );
  return (
    <div className={grid}>
      <List
        title="На проверке"
        total={d.pending_count}
        rows={d.pending.map(work)}
      />
      <List
        title="Просрочено"
        total={d.overdue_count}
        rows={d.overdue.map(work)}
      />
      <List
        title="Отстают от группы"
        total={d.behind_count}
        rows={d.behind.map((b) => (
          <>
            <strong>{b.full_name}</strong> · {percent(b.progress_percent)}
            <p>
              {b.group_name} · {percent(b.group_percent)} ·{" "}
              {courseName(d, b.course_id)}
            </p>
          </>
        ))}
      />
      <List
        limit={20}
        title="Возможные остановки"
        rows={d.possible_stops.map((s) => (
          <>
            {s.title} · Учеников {s.students}
            <p>{courseName(d, s.course_id)}</p>
          </>
        ))}
      />
      <List
        title="Группы"
        rows={d.groups.map((g) => (
          <>
            <strong>{g.group_name || "Без группы"}</strong> · Учеников{" "}
            {g.students}
            <p>
              Прогресс {percent(g.progress_percent)} · Оценка{" "}
              {g.average_grade ?? "—"} · Посещаемость{" "}
              {percent(g.attendance_percent)}
            </p>
          </>
        ))}
      />
      <List
        title="Диапазоны оценок"
        rows={d.grade_distribution.map((g) => (
          <>
            {g.low}–{g.high} баллов · Оценок {g.count}
          </>
        ))}
      />
    </div>
  );
}
const subscriptionLabels: Record<string, string> = {
  active: "Подписка активна",
  suspended: "Подписка приостановлена",
  scheduled: "Подписка запланирована",
  expired: "Срок подписки истёк",
};
function Organization({ data: d }: { data: OrganizationDashboard }) {
  const a = d.ai_usage,
    s = d.storage;
  const bytes = (n: number) => {
    const unit = n > 0 ? Math.min(4, Math.floor(Math.log10(n) / 3)) : 0;
    return (
      (n / 1000 ** unit).toLocaleString("ru", { maximumFractionDigits: 2 }) +
      " " +
      ["Б", "КБ", "МБ", "ГБ", "ТБ"][unit]
    );
  };
  return (
    <>
      <Metrics
        items={{
          Ученики: d.students,
          Преподаватели: d.teachers,
          Курсы: d.courses,
          Опубликовано: d.published_courses,
          "Завершение курсов": percent(d.completion_percent),
        }}
      />
      <section className={panel}>
        <h2 className="mb-3 text-xl font-semibold">Хранилище и тариф</h2>
        <p className="mb-3">
          Тариф {d.plan} · Действует {d.effective_plan} ·{" "}
          {subscriptionLabels[d.subscription_status] ??
            "Статус подписки неизвестен"}
        </p>
        {s.over_quota && <p role="alert">Лимит хранилища превышен</p>}
        <Metrics
          items={{
            Занято: bytes(s.used_bytes),
            Зарезервировано: bytes(s.reserved_bytes),
            Доступно: bytes(s.available_bytes),
            Лимит: bytes(s.limit_bytes),
          }}
        />
        <p className="mt-3">
          Конспекты лекций{" "}
          {d.features.lecture_summaries ? "доступны" : "недоступны"} · Версии
          оформления {d.features.theme_versions ? "доступны" : "недоступны"}
        </p>
      </section>
      <section className={panel}>
        <h2 className="mb-3 text-xl font-semibold">Использование ИИ</h2>
        <Metrics
          items={{
            Тесты: a.tests,
            "Генерации для банка": a.bank_generations,
            "Обратная связь": a.feedback,
            Конспекты: a.summaries,
            "Запросы конспектов": a.summary_requests,
          }}
        />
      </section>
      <Courses title="Популярные курсы" courses={d.popular_courses} />
    </>
  );
}
type Change = (value: Bucket) => void;
function Timeline({
  data: d,
  onBucket,
  selected,
  busy,
}: {
  data: AcademicDashboard;
  onBucket: Change;
  selected?: Bucket;
  busy?: boolean;
}) {
  const personal = !("students" in d);
  const value = (p: AcademicDashboard["timeline"][number]) =>
    personal ? p.average_grade : p.active_students;
  const max = Math.max(0, ...d.timeline.map((p) => value(p) ?? 0));
  const first = d.timeline.at(0),
    last = d.timeline.at(-1);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl font-semibold">Динамика</h2>
        <label className="grid gap-1 text-sm">
          Шаг периода
          <select
            className={selectStyle}
            value={selected ?? d.bucket}
            onChange={(e) => onBucket(e.target.value as Bucket)}
          >
            <option value="day">По дням</option>
            <option value="week">По неделям</option>
            <option value="month">По месяцам</option>
          </select>
        </label>
      </div>
      {busy && <p role="status">Обновление динамики…</p>}
      {first &&
      last &&
      d.timeline.some(
        (p) =>
          p.active_students ||
          p.average_grade !== null ||
          p.average_test_score !== null,
      ) ? (
        <>
          <p className="my-3">
            {personal
              ? "Средняя оценка · серый штрих — нет оценки, синяя линия — ноль"
              : "Активные ученики · максимум " + max}
          </p>
          <div
            aria-hidden
            className="flex h-28 items-end gap-px border-b border-base-border"
          >
            {d.timeline.map((p) => (
              <div
                key={p.period}
                title={p.period + " · " + (value(p) ?? "—")}
                className={
                  value(p) === null
                    ? "min-w-0 flex-1 min-h-px bg-slate-500"
                    : value(p) === 0
                      ? "min-w-0 flex-1 min-h-0.5 bg-primary"
                      : "min-w-0 flex-1 min-h-1 rounded-t bg-primary"
                }
                style={{ height: ((value(p) ?? 0) / (max || 1)) * 100 + "%" }}
              />
            ))}
          </div>
          <div className="flex justify-between text-sm">
            <span>{first.period}</span>
            {first !== last && <span>{last.period}</span>}
          </div>
          <details>
            <summary className="cursor-pointer focus-visible:ring-2 focus-visible:ring-primary py-3 font-semibold hover:underline">
              Данные по периодам
            </summary>
            <div
              tabIndex={0}
              role="region"
              aria-label="Показатели по периодам"
              className="overflow-auto focus:ring-2 focus:ring-primary"
            >
              <table className="min-w-96 w-full text-left text-sm [&_th]:p-2 [&_td]:p-2">
                <thead>
                  <tr>
                    <th>Начало</th>
                    <th>{personal ? "Активность" : "Активные ученики"}</th>
                    <th>Средняя оценка</th>
                    <th>Средний результат тестов</th>
                  </tr>
                </thead>
                <tbody>
                  {d.timeline.map((p) => (
                    <tr className="odd:bg-base-raised" key={p.period}>
                      <th scope="row" className="whitespace-nowrap">
                        {p.period}
                      </th>
                      <td>
                        {personal
                          ? p.active_students
                            ? "Есть"
                            : "Нет"
                          : p.active_students}
                      </td>
                      <td>{p.average_grade ?? "—"}</td>
                      <td>{percent(p.average_test_score)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p>Нет данных за период</p>
      )}
    </section>
  );
}
export function Report({
  data: d,
  onBucket,
  selected,
  busy,
}: {
  data: StudentDashboard | TeacherDashboard | OrganizationDashboard;
  onBucket: Change;
  selected?: Bucket;
  busy?: boolean;
}) {
  if ("tenant_id" in d) return <Organization data={d} />;
  return (
    <>
      <Metrics
        items={{
          Прогресс: percent(d.progress_percent),
          Посещаемость: percent(d.attendance_percent),
          "Средняя оценка": d.average_grade,
          "Средний результат тестов": percent(d.average_test_score),
          "Отметки посещаемости": d.marked_sessions,
          ...("students" in d ? { Ученики: d.students } : {}),
        }}
      />
      <p className="text-sm text-slate-600">
        Время · {d.timezone} · Прочерк означает отсутствие данных
      </p>
      {"students" in d ? <Teacher data={d} /> : <Student data={d} />}
      <Timeline selected={selected} busy={busy} data={d} onBucket={onBucket} />
      <Courses courses={d.courses} title="Курсы" />
    </>
  );
}
