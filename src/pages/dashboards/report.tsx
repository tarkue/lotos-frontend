import { ChevronDown } from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/shared/ui/table";
import { CourseLink } from "./course-link";
import { useEffect, useRef, useState, type ReactNode } from "react";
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

import { DashboardFilter } from "./filter";
const periods = [
  { value: "day", label: "По дням" },
  { value: "week", label: "По неделям" },
  { value: "month", label: "По месяцам" },
] as const;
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
      ? "@[980px]:grid-cols-5"
      : entries.length === 4
        ? "@[980px]:grid-cols-4"
        : "@[980px]:grid-cols-3";
  return (
    <div className="@container">
      <dl
        className={`grid grid-cols-1 @[296px]:grid-cols-2 gap-3 @[700px]:grid-cols-3 ${columns}`}
      >
        {entries.map(([label, value]) => (
          <div
            key={label}
            className="@max-[296px]:flex @max-[296px]:items-center @max-[296px]:justify-between @max-[296px]:gap-2 rounded-xl bg-white border border-base-border p-3 sm:p-4 @[296px]:@max-[700px]:last:odd:col-span-full"
          >
            <dt className="text-sm text-base-dark-gray">{label}</dt>
            <dd className="@min-[296px]:mt-1 text-lg/6 font-semibold tabular-nums">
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
  compact = false,
  id,
}: {
  title: string;
  rows: ReactNode[];
  total?: number;
  limit?: number;
  compact?: boolean;
  id?: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setScrollable(el.scrollHeight > el.clientHeight),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rows.length]);
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      className={`${panel} scroll-mt-[calc(var(--header-height)+1rem)]`}
    >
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
          ref={list}
          tabIndex={scrollable ? 0 : undefined}
          aria-label={title}
          className={`focus:ring-2 focus:ring-primary focus:ring-offset-2 mt-2 max-h-80 divide-y divide-base-border overflow-auto ${compact ? "lg:grid lg:grid-cols-2 lg:gap-x-3" : ""}`}
        >
          {rows.map((row, i) => (
            <li key={i} className={compact ? "py-1 text-sm" : "py-3"}>
              {row}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-base-dark-gray">Список пуст</p>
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
        <CourseLink
          key={c.course_id}
          className="block rounded-lg hover:bg-base-raised focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          courseId={c.course_id}
          id={`course-${c.course_id}`}
        >
          <strong className="text-primary underline">{c.title}</strong>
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
        </CourseLink>
      ))}
    />
  );
}
const grid = "grid min-w-0 items-start gap-4 md:grid-cols-2";
function Student({ data: d }: { data: StudentDashboard }) {
  const task = (section: string, t: Task) => (
    <>
      <strong>{t.title}</strong>
      <p>
        {t.kind === "test" ? "Тест" : "Домашняя работа"} ·{" "}
        {t.due_at ? date(t.due_at, d.timezone) : "Без срока"}
      </p>
      {t.revision_required && <p>Нужна доработка</p>}
      {t.exhausted && <p>Попытки исчерпаны</p>}
      <CourseLink
        className="block min-h-11 py-2.5 text-primary underline"
        courseId={t.course_id}
        id={`${section}-${t.course_id}-${t.kind}-${t.entity_id}`}
      >
        {courseName(d, t.course_id)}
      </CourseLink>
    </>
  );
  return (
    <div className={grid}>
      <List
        id="dashboard-tasks"
        title="Долги"
        rows={d.debts.map((t) => task("debt", t))}
      />
      <List
        limit={20}
        title="Ближайшие сроки"
        rows={d.deadlines.map((t) => task("deadline", t))}
      />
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
        {w.full_name}
        <CourseLink
          className="block py-2.5 text-primary underline"
          courseId={w.course_id}
          id={`work-${w.assignment_id}-${w.user_id}-${w.submission_id}`}
        >
          {courseName(d, w.course_id)}
        </CourseLink>
      </p>
      Срок {date(w.deadline, d.timezone)}
      {w.submitted_at && <p>Сдано {date(w.submitted_at, d.timezone)}</p>}
    </>
  );
  return (
    <div className={grid}>
      <List
        id="dashboard-tasks"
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
        compact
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
        <h2 className="mb-3 text-lg/6 font-semibold">Хранилище и тариф</h2>
        <p className="mb-3">
          Тариф {d.plan}
          {d.plan !== d.effective_plan && (
            <> · Действует {d.effective_plan}</>
          )}{" "}
          ·{" "}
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
        <h2 className="mb-3 text-lg/6 font-semibold">Использование ИИ</h2>
        <p className="mb-3 text-sm text-base-dark-gray">
          Итого за всё время по сохранённым данным организации
        </p>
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
  data: StudentDashboard | TeacherDashboard;
  onBucket: Change;
  selected?: Bucket;
  busy?: boolean;
}) {
  const [expanded, setExpanded] = useState(
    () => typeof window !== "undefined" && !!window.history.state?.dashboardPeriods,
  );
  const periodsRegion = useRef<HTMLDivElement>(null);
  const focusFromChart = useRef(false);
  function openFromChart() {
    if (expanded) {
      periodsRegion.current?.focus();
      return;
    }
    focusFromChart.current = true;
    setExpanded(true);
  }
  useEffect(() => {
    if (expanded && focusFromChart.current) {
      periodsRegion.current?.focus();
      focusFromChart.current = false;
    }
  }, [expanded]);
  useEffect(() => {
    const position = window.history.state?.dashboardPeriods;
    const region = periodsRegion.current;
    if (!position || !region) return;
    region.scrollTo(position.left, position.top);
    const state = { ...window.history.state };
    delete state.dashboardPeriods;
    window.history.replaceState(state, "");
  }, []);
  const personal = !("students" in d);
  const value = (p: AcademicDashboard["timeline"][number]) =>
    personal ? p.average_grade : p.active_students;
  const values = d.timeline.map(value).filter((v) => v !== null);
  const max = values.length ? Math.max(...values) : null;
  const first = d.timeline.at(0),
    last = d.timeline.at(-1);
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg/6 font-semibold">Динамика</h2>
        <div className="grid w-full gap-1 text-base sm:w-52">
          <label htmlFor="dashboard-period">Шаг периода</label>
          <DashboardFilter
            instanceId="dashboard-period"
            inputId="dashboard-period"
            isSearchable={false}
            options={periods}
            value={periods.find((p) => p.value === (selected ?? d.bucket))}
            onChange={(option) => {
              if (option) onBucket(option.value as Bucket);
            }}
          />
        </div>
      </div>
      {busy && <p role="status">Обновление динамики…</p>}
      {first &&
      last &&
      (("students" in d ? d.students > 0 : d.courses.length > 0) ||
        d.timeline.some(
          (p) =>
            p.active_students ||
            p.average_grade !== null ||
            p.average_test_score !== null,
        )) ? (
        <>
          <p className="my-3">
            {personal
              ? max === null
                ? "Нет оценок"
                : `Средняя оценка · максимум ${max} · серый штрих — нет оценки, синяя точка — ноль`
              : `Активные ученики · максимум ${max} · синяя точка — ноль`}
          </p>
          {max !== null && (
            <Button
              type="button"
              variant="ghost"
              size="none"
              aria-label="Открыть таблицу графика"
              aria-controls="dashboard-periods"
              aria-expanded={expanded}
              onClick={openFromChart}
              className="w-full items-stretch! tabular-nums text-base-dark-gray!"
            >
              <span className="flex flex-col justify-between text-right">
                {max > 0 && <span>{max}</span>}
                <span className="mt-auto">0</span>
              </span>
              <span className="flex min-w-0 flex-1 h-28 items-end gap-px border-y border-base-border">
                {d.timeline.map((p) => (
                  <span
                    key={p.period}
                    title={p.period + " · " + (value(p) ?? "—")}
                    className={
                      value(p) === null
                        ? "min-w-0 flex-1 min-h-0.5 bg-slate-500"
                        : value(p) === 0
                          ? "min-w-0 flex-1 min-h-2 bg-[radial-gradient(circle_at_center,var(--color-primary)_3px,transparent_3px)]"
                          : "min-w-0 flex-1 min-h-1 rounded-t bg-primary"
                    }
                    style={{
                      height: ((value(p) ?? 0) / (max || 1)) * 100 + "%",
                    }}
                  />
                ))}
              </span>
            </Button>
          )}
          <div className="flex flex-wrap justify-between gap-x-2 text-base">
            <span>{first.period}</span>
            {first !== last && <span>{last.period}</span>}
          </div>
          <Button
            type="button"
            variant="secondary"
            className="my-3 w-full whitespace-normal! sm:w-auto"
            aria-expanded={expanded}
            aria-controls="dashboard-periods"
            onClick={() => setExpanded((open) => !open)}
          >
            Данные по периодам
            <ChevronDown
              size={18}
              aria-hidden
              className={expanded ? "rotate-180" : ""}
            />
          </Button>
          {/* Keep the date and one, two or three complete metrics visible at the scroll limits. */}
          <Table
            containerProps={{
              hidden: !expanded,
              id: "dashboard-periods",
              ref: periodsRegion,
              role: "region",
              tabIndex: 0,
              "aria-label": "Показатели по периодам",
              className: "@container max-h-80 overflow-auto focus-visible:ring-2 focus-visible:ring-primary",
            }}
            className="w-[calc(300%-15rem)] @[20.5rem]:w-[calc(150%-3.75rem)] @[30rem]:w-full table-fixed border-separate border-spacing-0 text-base tabular-nums"
          >
            <TableHeader className="sticky top-0 z-10">
              <TableRow>
                <TableHead scope="col" className="sticky left-0 w-30 px-2">
                  Начало
                </TableHead>
                {[
                  personal ? "Активность" : "Активные ученики",
                  "Средняя оценка",
                  "Средний результат тестов",
                ].map((label) => (
                  <TableHead key={label} scope="col" className="px-1 whitespace-normal">
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.timeline.map((p) => (
                <TableRow key={p.period} className="bg-white">
                  <TableHead scope="row" className="sticky left-0 bg-inherit p-2">
                    {p.period}
                  </TableHead>
                  <TableCell>
                    {personal
                      ? p.active_students
                        ? "Есть"
                        : "Нет"
                      : p.active_students}
                  </TableCell>
                  <TableCell>{p.average_grade ?? "—"}</TableCell>
                  <TableCell>{percent(p.average_test_score)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
      <p className="text-sm text-base-dark-gray">
        Время · {d.timezone} · Прочерк означает отсутствие данных
      </p>
      {"students" in d ? <Teacher data={d} /> : <Student data={d} />}
      <Timeline selected={selected} busy={busy} data={d} onBucket={onBucket} />
      <Courses courses={d.courses} title="Курсы" />
    </>
  );
}
