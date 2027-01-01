"use client";
import { useSectionVersion } from "@/src/entity/course-version";
import { NativeDialog } from "@/src/shared/ui/modal";
import {
  CourseSection,
  TeacherCourseSidebar,
  useCourseReturnHref,
} from "@/src/widgets/course";
import { isAxiosError } from "axios";
import Link from "next/link";
import { Download } from "lucide-react";
import { Container } from "@/src/shared/ui/container";
import { handleSelectEscape, SelectField } from "@/src/shared/ui/select/field";
import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { SectionTabs } from "@/src/shared/ui/section-tabs";
import { Input } from "@/src/shared/ui/input";
import { Button } from "@/src/shared/ui/button";
import {
  JournalContext,
  exportsCsv,
  sections,
  dialogStyle,
  useJournal,
  useList,
  useOptions,
  studentLabel,
  lessonTime,
  type Student,
  type Lesson,
  type Change,
} from "./model";
import { Results } from "./controls";
import { LessonCard, LessonEditor } from "./sessions";
import { Grades } from "./grades";
import { HistoryCard } from "./history";

function ExportCsv() {
  const { course, request } = useJournal();
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState("sessions"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<{ message: string; outside: boolean }>();
  async function download() {
    setBusy(true);
    setError(undefined);
    try {
      const blob = await request<Blob>("export?kind=" + kind);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `journal-${course}-${kind}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      setError({
        outside: !dialog.current?.open,
        message:
          isAxiosError(e) && e.response?.status === 413
            ? "В CSV можно выгрузить не более 10 000 строк."
            : getApiErrorMessage(e, "Попробуйте ещё раз."),
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        size="small"
        className="min-h-11 min-w-11"
        variant="secondary"
        aria-label="Экспорт CSV"
        onClick={() => {
          setError(undefined);
          dialog.current?.showModal();
        }}
      >
        <Download size={18} aria-hidden />
        <span className="hidden sm:inline">Экспорт CSV</span>
      </Button>
      <NativeDialog
        onBackdrop={() => dialog.current?.close()}
        onKeyDownCapture={(event) =>
          handleSelectEscape(event, () => dialog.current?.close())
        }
        ref={dialog}
        aria-label="Экспорт CSV"
        className={dialogStyle + " max-w-md space-y-4"}
      >
        <h2 className="text-lg font-semibold">Экспорт CSV</h2>
        <p>Все записи курса без фильтров</p>
        <div className="flex flex-wrap gap-2">
          <SelectField
            label="Данные для экспорта"
            hideLabel
            className="w-full"
            disabled={busy}
            value={kind}
            options={Object.entries(exportsCsv).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={setKind}
          />
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Закрыть
          </Button>
          <Button variant="primary" loading={busy} onClick={download}>
            Скачать CSV
          </Button>
        </div>
        {error && !error.outside && (
          <p role="alert">Не удалось скачать CSV. {error.message}</p>
        )}
      </NativeDialog>
      {error?.outside && (
        <p role="alert" className="basis-full text-danger">
          Не удалось скачать CSV. {error.message}
        </p>
      )}
    </>
  );
}
function History({ page, go }: { page: number; go: (page: number) => void }) {
  const query = useList<Change>("history", page);
  const students = useOptions<Student>("students");
  const lessons = useOptions<Lesson>("sessions");
  const names = new Map(
    students.data?.map((s) => [s.student_id, studentLabel(s)]),
  );
  const topics = new Map(
    lessons.data?.map((l) => [l.id, l.topic + " · " + lessonTime(l)]),
  );
  return (
    <Results query={query} go={go} empty="Изменений пока нет">
      {(rows) =>
        rows.map((c) => (
          <HistoryCard key={c.id} change={c} names={names} topics={topics} />
        ))
      }
    </Results>
  );
}
function CourseLink({ course, title }: { course: number; title?: string }) {
  const href = useCourseReturnHref(course);
  return (
    <Link
      className="inline-flex min-h-11 items-center text-primary-hover hover:underline self-start max-w-full [overflow-wrap:anywhere]"
      href={href}
      prefetch={false}
    >
      ← К курсу {title || "№" + course}
    </Link>
  );
}
export function Workspace() {
  const dateId = useId();
  const { course, key } = useJournal();
  const version = useSectionVersion(course);
  const [view, setView] = useState(() => {
    const params = new URLSearchParams(
      typeof window === "undefined" ? "" : window.location.search,
    );
    const date = params.get("date") ?? "";
    const section = params.get("section");
    const sessionId = Number(params.get("session"));
    return {
      sessionId: section === "grades" && Number.isSafeInteger(sessionId) && sessionId > 0
        ? sessionId
        : undefined,
      date:
        /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
          ? date
          : "",
      section:
        section === "history" || section === "grades" ? section : "sessions",
    };
  });
  const { date, section } = view;
  function select({ section, date, sessionId }: {
    section: string;
    date: string;
    sessionId?: number;
  }) {
    const next = { section, date, sessionId };
    const url = new URL(window.location.href);
    if (next.sessionId) url.searchParams.set("session", String(next.sessionId));
    else url.searchParams.delete("session");
    if (next.date) url.searchParams.set("date", next.date);
    else url.searchParams.delete("date");
    if (next.section === "sessions") url.searchParams.delete("section");
    else url.searchParams.set("section", next.section);
    window.history.replaceState(null, "", url);
    setView(next);
    go(1);
  }
  const [page, go] = useState(1);
  const lessons = useList<Lesson>(
    "sessions",
    section === "sessions" ? page : 1,
    { date },
  );
  const info = useQuery({
    queryKey: [...key, "course"],
    queryFn: () => api.teacher.getCourse(course),
    enabled: lessons.isSuccess,
    retry: false,
    gcTime: 0,
  });
  return (
    <>
      <TeacherCourseSidebar courseId={course} title={info.data?.title} />
      {version && <p>Журнал общий для всех версий курса.</p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Журнал курса</h1>
        <div
          className={
            !lessons.data && !date && page === 1 && section === "sessions"
              ? "hidden"
              : "contents"
          }
        >
          <ExportCsv />
        </div>
      </div>
      {(lessons.data || date || page > 1 || section !== "sessions") && (
        <SectionTabs
          label="Разделы журнала"
          sections={sections}
          active={section}
          onSelect={(section) => select({ section, date })}
        />
      )}
      {section === "sessions" ? (
        <>
          {(lessons.data || date) && (
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex flex-wrap gap-2 items-end">
                <div className="grid min-w-0 gap-1 text-black">
                  <label htmlFor={dateId}>Дата занятия (местная)</label>
                  <Input
                    id={dateId}
                    type="date"
                    className="w-44 max-w-full px-2"
                    value={date}
                    onChange={(e) => {
                      select({ section, date: e.target.value });
                    }}
                  />
                </div>
                {date && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      select({ section, date: "" });
                    }}
                  >
                    Сбросить дату
                  </Button>
                )}
              </div>
              <LessonEditor date={date} />
            </div>
          )}
          <Results
            query={lessons}
            go={go}
            empty={
              date
                ? "На эту дату занятий нет"
                : "Занятий пока нет. Добавьте первое занятие."
            }
          >
            {(rows) => rows.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                onGrades={() => select({ section: "grades", date, sessionId: lesson.id })}
              />
            ))}
          </Results>
        </>
      ) : section === "grades" ? (
        <Grades
          page={page}
          go={go}
          sessionId={view.sessionId}
          showAll={() => select({ section, date })}
        />
      ) : (
        <History page={page} go={go} />
      )}
    </>
  );
}
export default function Journal({ course }: { course: number }) {
  const { role, user, isLoading } = useAuth();
  const [denied, deny] = useState(0);
  return (
    <Container
      component="main"
      className="min-w-0 flex-col gap-3 min-h-[70dvh] py-3 md:py-4 text-black"
    >
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user || denied === 401 ? (
        <Link href="/login" className="block text-primary">
          Войти в аккаунт
        </Link>
      ) : denied || !(role === RoleType.TEACHER || role === RoleType.ADMIN) ? (
        <>
          <CourseLink course={course} />
          <h1 role="alert">Нет доступа к журналу</h1>
        </>
      ) : (
        <JournalContext.Provider value={{ course, user: user.id, deny }}>
          <CourseSection course={course}>
            <Workspace key={`${user.id}:${role}:${course}`} />
          </CourseSection>
        </JournalContext.Provider>
      )}
    </Container>
  );
}

export { JournalContext, HistoryCard };
export { GradeFields } from "./grades";
