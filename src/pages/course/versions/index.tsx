"use client";
import { SnapshotColors } from "@/src/features/course-theme";
import { Disclosure } from "@/src/shared/ui/disclosure";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { courseHref } from "@/src/entity/course-version";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { courseLayout } from "../layout";
import { Snapshot, VersionView } from "./snapshot";
import { isAxiosError } from "axios";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import { Alert, ReleaseDialog } from "./history";
import { Editor, Preview, firstMissingTitle } from "./editor";
import { Changes } from "./compare";
import { useRestoreSection } from "./section-link";
import { NewDraft } from "./new-draft";
import { useWorkspace } from "./workspace";
import {
  type EditTarget,
  action,
  jumpLink,
  panel,
  publicationIssue,
  publishedPath,
} from "./model";

export default function Versions({
  course,
  version,
  path = [],
}: {
  course?: number;
  version?: string;
  path?: string[];
}) {
  const { user, role, isLoading } = useAuth();
  const admin = role === RoleType.ADMIN;
  const archived = course && version && /^\d+$/.test(version);
  return (
    <Container
      component="main"
      className={
        course
          ? courseLayout
          : "min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col gap-4 pt-6 pb-10 text-black sm:pt-9 [overflow-wrap:anywhere] px-5 md:px-5"
      }
    >
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user || (!admin && role !== RoleType.TEACHER) ? (
        <Denied message="Версии доступны только преподавателям и администраторам." />
      ) : archived ? (
        <Snapshot
          key={user.id + ":" + course + ":" + version}
          admin={admin}
          course={course}
          user={user.id}
          id={Number(version)}
          path={path}
        />
      ) : course ? (
        <Workspace
          key={user.id}
          user={user.id}
          course={course}
          admin={admin}
          path={path}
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
  path,
}: {
  course: number;
  user: number;
  admin: boolean;
  creating: boolean;
  path: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [target, setTarget] = useState<EditTarget>();
  const w = useWorkspace(user, course, creating ? "new" : "draft");
  const { draft, content, initial, conflict, latest, edit } = w;
  useRestoreSection(!!draft && !w.forbidden);
  // Only our own publication preserves positions. Another revision or a
  // restore may assign the same positions to unrelated materials.
  const permanent =
    draft && draft.revision === w.publishedRevision
      ? publishedPath(draft.content, path)
      : undefined;
  const destination = permanent
    ? "/catalog/courses/" + course + "/" + permanent.join("/")
    : undefined;
  const confirming = !!w.dialog;
  useEffect(() => {
    // The create option opens the confirmation once. Reloading must not reopen it.
    if (destination || (creating && draft && !confirming)) {
      router.replace(
        courseHref(
          destination ?? pathname ?? "/catalog/courses/" + course,
          params,
          "draft",
        ),
        {
          scroll: false,
        },
      );
    }
  }, [
    creating,
    draft,
    confirming,
    pathname,
    router,
    destination,
    params,
    course,
  ]);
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
    if (!latest) return;
    comparison.current?.focus({ preventScroll: true });
    comparison.current?.scrollIntoView({ block: "start" });
  }, [latest]);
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
      {(!draft || !content || w.stale) && (
        <TeacherCourseSidebar courseId={course} title={draft?.content.title} />
      )}
      {w.error && !w.dialog && <Alert>{w.error}</Alert>}
      {w.busy && !w.dialog && (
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
            <>
              <SnapshotColors course={course} version="draft" pending />
              <p role="status">Загрузка черновика…</p>
            </>
          ) : unopened ? (
            <section className={panel}>
              <p>
                Включить версии для курса №{course}? Текущий курс сохранится как
                версия 1 и останется доступен ученикам. Дальнейшие изменения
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
          <VersionView
            course={course}
            content={content}
            version="draft"
            path={permanent ?? path}
            editing={target}
            onEdit={setTarget}
          />
          <fieldset
            id="draft"
            tabIndex={-1}
            disabled={w.busy}
            className="grid w-full min-w-0 items-start gap-4 text-black"
          >
            {conflict && (
              <section
                className={panel + " col-span-full"}
                id="conflict"
                tabIndex={-1}
                ref={comparison}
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
              <Disclosure
                searchable
                className={panel + " col-span-full"}
                label="Мои правки до замены"
              >
                <p className="text-base text-dark-gray">
                  Копия доступна до ухода со страницы.
                </p>
                <Preview content={w.copy} />
              </Disclosure>
            )}
            <div className="grid min-w-0 gap-3">
              {(admin || target || edit || conflict) && (
                <section
                  ref={saveSection}
                  id="save"
                  tabIndex={-1}
                  aria-describedby={
                    needsSave ? "save-before-publish" : undefined
                  }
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
                        onClick={() => setTarget(invalid.target)}
                      >
                        К полю «{invalid.label}»
                      </Button>
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {(edit || target) && (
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
                    )}
                    {admin && (
                      <Button
                        className={action}
                        variant={w.locked || issue ? "secondary" : "primary"}
                        disabled={w.locked || !!issue}
                        onClick={w.requestPublication}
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
              )}
              {target && (
                <div className="grid min-w-0 gap-4">
                  <Button variant="muted" onClick={() => setTarget(undefined)}>
                    Закрыть редактор
                  </Button>
                  <Editor
                    target={target}
                    select={setTarget}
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
              )}
            </div>
          </fieldset>
          {w.dialog && <ReleaseDialog {...w.dialog} />}
        </>
      )}
    </>
  );
}

export { Editor, Preview, Changes, ReleaseDialog };
export { DraftForm } from "./new-draft";
export type { Content, Version } from "./model";
