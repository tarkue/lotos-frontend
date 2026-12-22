"use client";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { replaceEqualDeep, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import { History, ReleaseDialog } from "./history";
import { Editor, Preview } from "./editor";
import {
  action,
  field,
  panel,
  publicationIssue,
  type Draft,
  type Version,
  type Content,
} from "./model";

export default function Versions({ course }: { course?: number }) {
  const { user, role, isLoading } = useAuth();
  if (isLoading) return <p role="status">Загрузка…</p>;
  if (!user || (role !== RoleType.ADMIN && role !== RoleType.TEACHER))
    return (
      <p role="alert">
        Версии доступны только преподавателям и администраторам.
      </p>
    );
  return (
    <Workspace
      key={user.id}
      user={user.id}
      admin={role === RoleType.ADMIN}
      course={course}
    />
  );
}

function Workspace({
  course,
  user,
  admin,
}: {
  course?: number;
  user: number;
  admin: boolean;
}) {
  const router = useRouter();
  const root = "/courses/" + course;
  const [created, setCreated] = useState<number>();
  const [title, setTitle] = useState("");
  const [saved, setSaved] = useState<Draft>();
  const [edit, setEdit] = useState<Content>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stale, setStale] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [latest, setLatest] = useState<Draft>();
  const [confirm, setConfirm] = useState<Version | "publish">();

  const options = {
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  };
  const read = () => api.request<Draft>({ url: root + "/draft" });
  const initial = useQuery({
    ...options,
    queryKey: ["course-draft", user, course],
    enabled: !!course,
    queryFn: read,
  });
  const draft = saved ?? initial.data;
  const content = edit ?? draft?.content;
  const history = useQuery({
    ...options,
    queryKey: ["course-versions", user, course],
    enabled: !!draft,
    queryFn: () => api.request<Version[]>({ url: root + "/versions" }),
  });
  const issue = publicationIssue(content);
  const locked = !!edit || conflict;
  useEffect(() => {
    if (!edit) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edit]);
  useEffect(() => {
    if (conflict || error || stale)
      document.querySelector<HTMLElement>("[data-version-alert]")?.focus();
  }, [conflict, error, stale]);
  function accept(next: Draft) {
    setSaved(next);
    setEdit(undefined);
    setLatest(undefined);
    setConflict(false);
    setStale(false);
  }
  async function run(job: () => Promise<void>) {
    if (busy) return;
    const trigger = document.activeElement;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await job();
    } catch (e) {
      if (draft && isAxiosError(e) && e.response?.status === 409) {
        setConflict(true);
        setLatest(undefined);
      } else
        setError(
          getApiErrorMessage(
            e,
            "Не удалось выполнить действие. Попробуйте снова.",
          ),
        );
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        if (
          document.activeElement === document.body &&
          trigger instanceof HTMLButtonElement &&
          trigger.isConnected
        )
          trigger.focus({ preventScroll: true });
      });
    }
  }
  const revision = { expected_revision: draft?.revision };
  async function release(message: string) {
    if (!confirm || !admin || locked) return;
    const path = confirm === "publish" ? "publish" : confirm.id + "/restore";
    setConfirm(undefined);

    const version = await api.request<Version>({
      url: root + "/versions/" + path,
      method: "POST",
      data: { ...revision, message },
    });
    setNotice("Опубликована версия " + version.number + ".");

    void history.refetch();
    try {
      accept(await read());
    } catch {
      setStale(true);
    }
  }
  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4 px-3 py-5 sm:px-6">
      {course && draft && (
        <TeacherCourseSidebar courseId={course} title={draft.content.title} />
      )}
      <h1 className="text-2xl font-semibold">
        {course ? "Версии курса" : "Новый черновик"}
      </h1>
      <div
        role="status"
        className="sticky top-2 z-10 empty:hidden rounded-lg bg-base-raised px-3 py-2"
      >
        {busy ? "Выполняем запрос…" : notice}
      </div>
      {error && (
        <p data-version-alert tabIndex={-1} role="alert" className={panel}>
          {error}
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        {stale ? (
          <div className={panel}>
            <p data-version-alert tabIndex={-1} role="alert">
              Публикация завершена. Не удалось обновить черновик.
            </p>
            <Button
              className={action}
              onClick={() => run(async () => accept(await read()))}
            >
              Обновить черновик
            </Button>
          </div>
        ) : !course ? (
          <form
            className={panel}
            onSubmit={(e) => {
              e.preventDefault();
              if (!created && title.trim())
                void run(async () => {
                  const result = await api.request<Draft>({
                    url: "/course-drafts",
                    method: "POST",
                    data: { title: title.trim() },
                  });
                  setCreated(result.course_id);
                  router.replace("/catalog/versions/" + result.course_id);
                });
            }}
          >
            <label className="block">
              Название курса
              <input
                required
                maxLength={255}
                className={field}
                disabled={!!created}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            {created && (
              <a
                className="block underline"
                href={"/catalog/versions/" + created}
              >
                Открыть созданный черновик
              </a>
            )}
            <p>До публикации курс скрыт от учеников.</p>
            <Button disabled={!!created || !title.trim()} className={action}>
              Создать черновик
            </Button>
          </form>
        ) : !draft || !content ? (
          initial.isPending ? (
            <p>Загрузка черновика…</p>
          ) : isAxiosError(initial.error) &&
            initial.error.response?.status === 404 &&
            initial.error.response.data?.detail ===
              "Open a course draft first" ? (
            <div className={panel}>
              <p>
                Включить версии для курса №{course}? Текущий курс останется
                доступен ученикам. Дальнейшие изменения нужно будет публиковать
                через черновик.
              </p>
              <Button
                className={action}
                onClick={() =>
                  run(async () =>
                    accept(
                      await api.request<Draft>({
                        url: root + "/draft",
                        method: "POST",
                      }),
                    ),
                  )
                }
              >
                Включить версии
              </Button>
            </div>
          ) : (
            <div className={panel}>
              <p role="alert">{getApiErrorMessage(initial.error)}</p>
              <Button onClick={() => initial.refetch()}>Повторить</Button>
            </div>
          )
        ) : (
          <>
            <div className={panel}>
              <h2 className="font-semibold">
                Черновик · ревизия {draft.revision}
              </h2>
              <p>
                {edit
                  ? "Есть несохранённые изменения."
                  : "Изменения видны ученикам только после публикации."}
              </p>
              {!admin && (
                <p>Публикация и восстановление доступны администратору.</p>
              )}
            </div>
            {conflict && (
              <div className={panel}>
                <p data-version-alert tabIndex={-1} role="alert">
                  Ревизия изменилась. Проверьте актуальный черновик перед
                  продолжением.
                </p>
                <Button
                  className={action}
                  onClick={() => run(async () => setLatest(await read()))}
                >
                  Сравнить с сервером
                </Button>
                {latest && (
                  <>
                    <h2>На сервере · ревизия {latest.revision}</h2>
                    <Preview content={latest.content} />
                    <Button
                      className={action}
                      variant="danger"
                      onClick={() => {
                        accept(latest);
                        void history.refetch();
                      }}
                    >
                      {edit
                        ? "Отменить мои правки и загрузить"
                        : "Загрузить ревизию"}
                    </Button>
                  </>
                )}
              </div>
            )}
            <Editor
              original={draft.content}
              content={content}
              change={(v) => {
                setEdit(
                  replaceEqualDeep(draft.content, v) === draft.content
                    ? undefined
                    : v,
                );
                setNotice("");
              }}
              locked={locked}
              generate={(module_position, material_position) =>
                run(async () => {
                  accept(
                    await api.request<Draft>({
                      url: root + "/draft/generate-test",
                      method: "POST",
                      data: {
                        ...revision,
                        module_position,
                        material_position,
                        num_questions: 5,
                      },
                    }),
                  );
                  setNotice("Тест добавлен в черновик.");
                })
              }
            />
            <div className={panel}>
              {edit &&
              (!content.title.trim() ||
                content.modules.some(
                  (m) =>
                    !m.title.trim() || m.materials.some((a) => !a.title.trim()),
                )) ? (
                <p role="alert">Заполните все названия.</p>
              ) : (
                <Button
                  className={action}
                  disabled={!edit || conflict}
                  onClick={() =>
                    run(async () => {
                      accept(
                        await api.request<Draft>({
                          url: root + "/draft",
                          method: "PUT",
                          data: { ...revision, content },
                        }),
                      );
                      setNotice("Черновик сохранён.");
                    })
                  }
                >
                  Сохранить черновик
                </Button>
              )}
              {issue && <p>{issue}</p>}
              {admin && (
                <Button
                  variant="secondary"
                  className={action}
                  disabled={locked || !!issue}
                  onClick={() => setConfirm("publish")}
                >
                  Опубликовать
                </Button>
              )}
            </div>
            <History
              key={draft.revision}
              history={history}
              admin={admin}
              locked={locked}
              root={root}
              setConfirm={setConfirm}
              run={run}
            />
            {confirm && (
              <ReleaseDialog
                confirm={confirm}
                revision={draft.revision}
                cancel={() => setConfirm(undefined)}
                release={(message) => run(() => release(message))}
              />
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
