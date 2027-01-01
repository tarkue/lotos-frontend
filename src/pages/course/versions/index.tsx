"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { courseLayout } from "../layout";
import { Snapshot } from "./snapshot";
import { isAxiosError } from "axios";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import { Alert, History, ReleaseDialog } from "./history";
import { Editor, Preview, firstMissingTitle, focusTitle } from "./editor";
import { Changes } from "./compare";
import { useRestoreSection } from "./section-link";
import { NewDraft } from "./new-draft";
import { useWorkspace } from "./workspace";
import { action, jumpLink, panel, publicationIssue } from "./model";

export default function Versions({
  course,
  version,
}: {
  course?: number;
  version?: string;
}) {
  const { user, role, isLoading } = useAuth();
  const admin = role === RoleType.ADMIN;
  const archived = course && version && /^\d+$/.test(version);
  return (
    <Container
      component="main"
      className={
        archived
          ? courseLayout
          : "min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col gap-4 pt-6 pb-10 text-black sm:pt-9 [overflow-wrap:anywhere] " +
            (course ? "" : "px-5 md:px-5")
      }
    >
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user || (!admin && role !== RoleType.TEACHER) ? (
        <Denied message="Версии доступны только преподавателям и администраторам." />
      ) : archived ? (
        <Snapshot
          key={user.id}
          course={course}
          user={user.id}
          id={Number(version)}
        />
      ) : course ? (
        <Workspace
          key={user.id}
          user={user.id}
          course={course}
          admin={admin}
          creating={admin && version === "new"}
        />
      ) : (
        <>
          <Typography.Heading>Новый черновик</Typography.Heading>
          <NewDraft key={user.id} user={user.id} />
        </>
      )}
    </Container>
  );
}
function Denied({ message }: { message: string }) {
  return (
    <>
      <Typography.Heading>Версии курса</Typography.Heading>
      <p role="alert">{message}</p>
      <Link className={jumpLink} href={Endpoint.ALL_COURSES}>
        В каталог курсов
      </Link>
    </>
  );
}

function Workspace({
  course,
  user,
  admin,
  creating,
}: {
  course: number;
  user: number;
  admin: boolean;
  creating: boolean;
}) {
  const router = useRouter();
  const w = useWorkspace(user, course, creating);
  const { draft, content, initial, history, preview, conflict, latest, edit } =
    w;
  useRestoreSection(!!draft && !w.forbidden);
  // The create option opens the confirmation once. Reloading must not reopen it.
  useEffect(() => {
    if (creating && draft && !w.confirm) {
      router.replace("/catalog/courses/" + course + "?version=draft", {
        scroll: false,
      });
    }
  }, [creating, draft, w.confirm, course, router]);
  const saveSection = useRef<HTMLElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const needsSave = w.needsSave && !!draft && !!edit;
  useLayoutEffect(() => {
    if (!needsSave) return;
    const target = saveButton.current?.matches(":enabled")
      ? saveButton.current
      : saveSection.current;
    target?.focus({ preventScroll: true });
    saveSection.current?.scrollIntoView({ block: "center" });
  }, [needsSave, creating]);
  const comparison = useRef<HTMLElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (!preview && !latest) return;
    comparison.current?.focus({ preventScroll: true });
    comparison.current?.scrollIntoView({ block: "start" });
  }, [preview, latest]);
  useLayoutEffect(() => {
    if (w.notice && !w.stale) status.current?.focus();
  }, [w.notice, w.stale]);
  if (w.forbidden)
    return <Denied message="Недостаточно прав для работы с этим курсом." />;
  const unopened =
    isAxiosError(initial.error) &&
    initial.error.response?.status === 404 &&
    initial.error.response.data?.detail === "Open a course draft first";
  const issue = publicationIssue(content);
  const invalid = content && firstMissingTitle(content);
  return (
    <>
      <TeacherCourseSidebar courseId={course} title={draft?.content.title} />
      <Typography.Heading id="draft" tabIndex={-1} className="scroll-mt-24">
        Черновик курса
      </Typography.Heading>
      {w.error && !w.confirm && <Alert>{w.error}</Alert>}
      {w.busy && !w.confirm && (
        <p role="status" className="sr-only">
          Выполняем запрос…
        </p>
      )}
      {w.notice && !w.stale && (
        <p
          ref={status}
          tabIndex={-1}
          role="status"
          className="scroll-mt-24 rounded-xl bg-status-success p-3 text-green"
        >
          {w.notice}
        </p>
      )}
      {w.stale ? (
        <div className={panel}>
          <Alert>Публикация завершена. Не удалось обновить черновик.</Alert>
          <Button className={action} loading={w.busy} onClick={w.refresh}>
            Обновить черновик
          </Button>
        </div>
      ) : !draft || !content ? (
        <>
          {initial.isPending ? (
            <p role="status">Загрузка черновика…</p>
          ) : unopened ? (
            <section className={panel}>
              <p>
                Включить версии для курса №{course}? Текущий курс сохранится
                как версия 1 и останется доступен ученикам. Дальнейшие изменения
                нужно будет публиковать через общий черновик.
              </p>
              <Button className={action} loading={w.busy} onClick={w.open}>
                Включить версии
              </Button>
            </section>
          ) : (
            <div className={panel}>
              <p role="alert">{getApiErrorMessage(initial.error)}</p>
              <Button onClick={() => initial.refetch()}>Повторить</Button>
            </div>
          )}
        </>
      ) : (
        <>
          <fieldset
            disabled={w.busy}
            className="grid min-w-0 items-start gap-4"
          >
            {conflict && (
              <section
                className={panel + " col-span-full"}
                id="conflict"
                tabIndex={-1}
                ref={latest ? comparison : undefined}
              >
                <Alert>
                  Ревизия изменилась. Проверьте актуальный черновик перед
                  продолжением.
                </Alert>
                {!latest ? (
                  <Button className={action} onClick={w.compareServer}>
                    Сравнить с сервером
                  </Button>
                ) : (
                  <>
                    <Changes
                      local={content}
                      other={latest.content}
                      conflict
                      localName={edit ? "Мои правки" : "Мой черновик"}
                      otherName={"На сервере · ревизия " + latest.revision}
                    />
                    {edit && (
                      <p>
                        Серверная версия заменит ввод в редакторе. Копия ваших
                        правок останется до ухода со страницы.
                      </p>
                    )}
                    <Button
                      className={action}
                      variant="secondary"
                      onClick={w.replace}
                    >
                      {edit ? "Заменить ввод ревизией " : "Загрузить ревизию "}
                      {latest.revision}
                    </Button>
                  </>
                )}
              </section>
            )}
            {w.copy && (
              <details className={panel + " col-span-full"}>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary-hover hover:underline">
                  Мои правки до замены
                </summary>
                <p className="text-base text-dark-gray">
                  Копия доступна до ухода со страницы.
                </p>
                <Preview content={w.copy} />
              </details>
            )}
            {preview && (
              <section
                className={panel + " col-span-full"}
                aria-labelledby="comparison-heading"
                ref={comparison}
                tabIndex={-1}
              >
                <Typography.Title id="comparison-heading">
                  Сравнение с версией {preview.version.number}
                </Typography.Title>
                <Changes
                  local={content}
                  other={preview.content}
                  otherName={"Версия " + preview.version.number}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className={action}
                    onClick={w.closePreview}
                  >
                    Закрыть сравнение
                  </Button>
                  {admin && (
                    <Button
                      className={action}
                      disabled={w.locked}
                      variant="danger"
                      onClick={() => w.requestConfirmation(preview.version)}
                    >
                      Восстановить версию {preview.version.number}
                    </Button>
                  )}
                </div>
                {admin && w.locked && (
                  <p className="text-base text-dark-gray">
                    {conflict
                      ? "Сначала разрешите конфликт ревизий."
                      : "Перед восстановлением сохраните свои изменения."}
                  </p>
                )}
              </section>
            )}
            <div className="grid min-w-0 gap-3">
              <section
                ref={saveSection}
                id="save"
                tabIndex={-1}
                aria-describedby={needsSave ? "save-before-publish" : undefined}
                className={panel}
              >
                {needsSave && (
                  <p
                    id="save-before-publish"
                    role="status"
                    className="font-semibold"
                  >
                    Чтобы создать версию, сначала сохраните изменения в
                    черновике.
                  </p>
                )}
                {(!needsSave || conflict) && (
                  <p className="text-dark-gray">
                    {conflict
                      ? "Сначала разрешите конфликт ревизий."
                      : edit
                        ? "Есть несохранённые изменения."
                        : "Изменения видны ученикам только после публикации."}
                  </p>
                )}
                {invalid && edit && (
                  <div className="space-y-2">
                    <p role="alert" className="text-red">
                      {invalid.error}
                    </p>
                    <Button
                      className={action}
                      variant="secondary"
                      onClick={() => focusTitle(invalid.id)}
                    >
                      К полю «{invalid.label}»
                    </Button>
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button
                    ref={saveButton}
                    aria-describedby={
                      needsSave ? "save-before-publish" : undefined
                    }
                    id="save-draft"
                    className={action}
                    disabled={!edit || conflict || !!invalid}
                    onClick={() => w.write({ content })}
                  >
                    Сохранить черновик
                  </Button>
                  {admin && (
                    <Button
                      className={action}
                      variant={w.locked || issue ? "secondary" : "primary"}
                      disabled={w.locked || !!issue}
                      onClick={() => w.requestConfirmation("publish")}
                    >
                      Опубликовать
                    </Button>
                  )}
                </div>
                {admin && issue && (
                  <p className="text-base text-dark-gray">{issue}</p>
                )}
                {!admin && (
                  <p className="text-base text-dark-gray">
                    Публикация и восстановление доступны администратору.
                  </p>
                )}
              </section>
              <details
                className="min-w-0"
                onToggle={(event) => w.setHistoryOpen(event.currentTarget.open)}
              >
                <summary className="cursor-pointer py-1 font-semibold text-primary-hover">
                  Сравнить с публикацией
                </summary>
                {w.historyOpen && (
                  <History
                    versions={history.data}
                    error={
                      history.isError
                        ? getApiErrorMessage(history.error)
                        : undefined
                    }
                    retry={() => history.refetch()}
                    compare={w.compare}
                    selected={preview?.version.id}
                  />
                )}
              </details>
              <div className="grid min-w-0 gap-4">
                <Editor
                  original={draft.content}
                  content={content}
                  revision={edit?.revision ?? draft.revision}
                  change={w.change}
                  locked={w.locked}
                  conflict={conflict}
                  generate={(module_position, material_position) =>
                    w.write({
                      module_position,
                      material_position,
                      num_questions: 5,
                    })
                  }
                />
              </div>
            </div>
          </fieldset>
          {w.confirm && (
            <ReleaseDialog
              confirm={w.confirm}
              revision={draft.revision}
              cancel={w.cancel}
              release={w.release}
              busy={w.busy}
              error={w.error}
              initialMessage={w.initialMessage}
            />
          )}
        </>
      )}
    </>
  );
}

export { Editor, Preview, Changes, Alert, History, ReleaseDialog };
export { DraftForm } from "./new-draft";
export type { Content, Version } from "./model";
