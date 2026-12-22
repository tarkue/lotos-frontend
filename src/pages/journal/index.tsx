"use client";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { isAxiosError } from "axios";
import Link from "next/link";
import { useState } from "react";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import {
  JournalContext,
  exportsCsv,
  field,
  sections,
  useJournal,
  useList,
  type Lesson,
  type Change,
} from "./model";
import { Results } from "./controls";
import { LessonCard, LessonEditor } from "./sessions";
import { Grades } from "./grades";
import { HistoryCard } from "./history";

function ExportCsv() {
  const { course, request } = useJournal();
  const [kind, setKind] = useState("sessions"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const blob = await request<Blob>("export?kind=" + kind);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `journal-${course}-${kind}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      setError(
        isAxiosError(e) && e.response?.status === 413
          ? "В CSV можно выгрузить не более 10 000 строк."
          : getApiErrorMessage(e, "Не удалось скачать CSV"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <select
          className={field + " sm:w-auto"}
          aria-label="Данные для экспорта"
          disabled={busy}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {Object.entries(exportsCsv).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Button variant="secondary" loading={busy} onClick={download}>
          Скачать CSV
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function History({ page, go }: { page: number; go: (page: number) => void }) {
  const query = useList<Change>("history", page);
  return (
    <Results query={query} go={go} empty="Изменений пока нет">
      {(rows) => rows.map((c) => <HistoryCard key={c.id} change={c} />)}
    </Results>
  );
}
function Workspace() {
  const { course } = useJournal();
  const [section, setSection] = useState("sessions"),
    [page, go] = useState(1);
  const lessons = useList<Lesson>(
    "sessions",
    section === "sessions" ? page : 1,
  );
  return (
    <>
      <TeacherCourseSidebar courseId={course} ready={lessons.isSuccess} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Журнал курса</h1>
        <div hidden={!lessons.data && page === 1 && section === "sessions"}>
          <ExportCsv />
        </div>
      </div>
      {(lessons.data || page > 1 || section !== "sessions") && (
        <nav
          aria-label="Разделы журнала"
          className="flex flex-wrap gap-1 rounded-xl bg-base p-1"
        >
          {Object.entries(sections).map(([k, v]) => (
            <Button
              size="small"
              className="min-h-11 flex-1 text-sm"
              variant={section === k ? "primary" : "ghost"}
              aria-pressed={section === k}
              key={k}
              onClick={() => {
                setSection(k);
                go(1);
              }}
            >
              {v}
            </Button>
          ))}
        </nav>
      )}
      {section === "sessions" ? (
        <>
          {lessons.data && <LessonEditor />}
          <Results
            query={lessons}
            go={go}
            empty="Занятий пока нет. Добавьте первое занятие."
          >
            {(rows) => rows.map((l) => <LessonCard key={l.id} lesson={l} />)}
          </Results>
        </>
      ) : section === "grades" ? (
        <Grades page={page} go={go} />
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
    <main className="mx-auto min-h-[70dvh] w-full max-w-5xl space-y-4 px-3 py-6 text-black sm:px-6">
      <Link
        className="text-primary hover:underline"
        href={"/catalog/courses/" + course}
        prefetch={false}
      >
        ← К курсу №{course}
      </Link>
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user || denied === 401 ? (
        <Link href="/login" className="block text-primary">
          Войти в аккаунт
        </Link>
      ) : denied || !(role === RoleType.TEACHER || role === RoleType.ADMIN) ? (
        <h1 role="alert">Нет доступа к журналу</h1>
      ) : (
        <JournalContext.Provider value={{ course, user: user.id, deny }}>
          <Workspace key={`${user.id}:${role}:${course}`} />
        </JournalContext.Provider>
      )}
    </main>
  );
}
