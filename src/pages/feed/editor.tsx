import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { postsClient, type Course } from "./api";
import type { Action } from "./card";
import { CoursePicker } from "./course-picker";

export function Editor({
  action,
  courses,
  admin,
  initialCourse,
  onClose,
  onSuccess,
}: {
  action: Action;
  courses: Course[];
  admin: boolean;
  initialCourse?: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const post = action.mode === "create" ? undefined : action.post;
  const removing = action.mode === "delete";
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const defaultTarget = initialCourse?.toString() ?? (admin ? "global" : "");
  const [target, setTarget] = useState(defaultTarget);
  const [confirm, setConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const dirty =
    title !== (post?.title ?? "") ||
    body !== (post?.body ?? "") ||
    target !== defaultTarget;
  const content = { title: title.trim(), body: body.trim() };
  const valid = !!(content.title && content.body && (post || target));
  const save = useMutation({
    mutationFn: async () => {
      if (action.mode === "delete") {
        await postsClient.remove(action.post.id);
        return;
      }
      if (action.mode === "edit") {
        await postsClient.edit(action.post.id, content);
        return;
      }
      await postsClient.create(
        target === "global"
          ? { ...content, audience: "global" }
          : { ...content, audience: "course", course_id: Number(target) },
      );
    },
    onSuccess,
    retry: false,
  });
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (save.isError) errorMessage.current?.focus();
  }, [save.isError]);
  function dismiss() {
    dialog.current?.close();
    onClose();
  }
  function close() {
    if (save.isPending) return;
    if (dirty) setConfirm(true);
    else dismiss();
  }
  const heading = removing
    ? "Удалить объявление?"
    : post
      ? "Изменить объявление"
      : "Новое объявление";
  return (
    <>
      <dialog
        ref={dialog}
        closedby="none"
        aria-label={heading}
        className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl bg-white p-4 shadow-xl backdrop:bg-black/35 sm:p-6"
        onKeyDown={(event) => {
          // Repeated native Escape can force-close a dialog without a cancellable event.
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!event.repeat) close();
        }}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!save.isPending && (removing || valid)) save.mutate();
          }}
        >
          <h2 className="mb-5 text-xl font-semibold">{heading}</h2>
          {removing ? (
            <p className="[overflow-wrap:anywhere]">
              «{post?.title}» исчезнет из ленты. Восстановить объявление нельзя.
            </p>
          ) : (
            <fieldset className="grid min-w-0 gap-4" disabled={save.isPending}>
              {!post && (
                <CoursePicker
                  courses={courses}
                  global={admin}
                  value={target}
                  invalid={submitted && !target}
                  onChange={setTarget}
                />
              )}
              <Input
                label="Заголовок"
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={submitted && !content.title}
                aria-describedby={
                  submitted && !content.title ? "title-error" : undefined
                }
              />
              {submitted && !content.title && (
                <p id="title-error" role="alert">
                  Введите заголовок
                </p>
              )}
              <TextArea
                label="Текст объявления"
                rows={6}
                maxLength={20000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                aria-invalid={submitted && !content.body}
                aria-describedby={
                  submitted && !content.body ? "body-error" : undefined
                }
              />
              {submitted && !content.body && (
                <p id="body-error" role="alert">
                  Введите текст объявления
                </p>
              )}
            </fieldset>
          )}
          {save.isError && (
            <p
              role="alert"
              ref={errorMessage}
              tabIndex={-1}
              className="mt-3 text-danger [overflow-wrap:anywhere]"
            >
              {getApiErrorMessage(
                save.error,
                removing
                  ? "Не удалось удалить объявление"
                  : "Не удалось сохранить объявление",
              )}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={save.isPending}
              onClick={close}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant={removing ? "danger" : "primary"}
              loading={save.isPending}
            >
              {removing ? "Удалить" : post ? "Сохранить" : "Опубликовать"}
            </Button>
          </div>
        </form>
      </dialog>
      {confirm && (
        <UnsavedChangesDialog
          canSave={valid}
          onCancel={() => setConfirm(false)}
          onDiscard={dismiss}
          onSave={
            post
              ? () => {
                  setConfirm(false);
                  save.mutate();
                }
              : undefined
          }
        />
      )}
    </>
  );
}
