import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { TextArea } from "@/src/shared/ui/textarea";
import { Typography } from "@/src/shared/ui/typography";
import { NativeDialog } from "@/src/shared/ui/modal";
import { cycleDialogFocus } from "@/src/shared/ui/modal/ui/cycle-focus";
import { messageSchema, action, type Version } from "./model";

export function Alert({ children }: { children: React.ReactNode }) {
  const target = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    target.current?.focus({ preventScroll: true });
    target.current?.scrollIntoView({ block: "center" });
  }, [children]);
  return (
    <p
      ref={target}
      tabIndex={-1}
      role="alert"
      className="scroll-mt-24 rounded-xl bg-status-error p-3 text-red"
    >
      {children}
    </p>
  );
}

export function ReleaseDialog({
  confirm,
  revision,
  cancel,
  release,
  busy,
  error,
  initialMessage,
}: {
  confirm: Version | "publish";
  revision: number;
  cancel: () => void;
  release: (message: string) => void;
  busy: boolean;
  error?: string;
  initialMessage?: string;
}) {
  const [message, setMessage] = useState(initialMessage ?? "");
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const publishing = confirm === "publish";
  return (
    <NativeDialog
      ref={dialog}
      aria-labelledby="release-title"
      aria-describedby="release-description"
      onKeyDown={cycleDialogFocus}
      onBackdrop={() => {
        if (!busy) cancel();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100dvw-2rem)] max-w-md rounded-2xl bg-base text-black backdrop:bg-modal backdrop:backdrop-blur-xs"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) cancel();
      }}
    >
      <form
        className="space-y-3 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = messageSchema.safeParse(message);
          if (!busy && parsed.success) release(parsed.data);
        }}
      >
        <Typography.Title id="release-title">
          {publishing
            ? "Создать версию курса?"
            : "Восстановить версию " + confirm.number + "?"}
        </Typography.Title>
        <p id="release-description">
          {publishing
            ? "Новая версия сохранится в истории и сразу станет доступна ученикам. Источник — общий черновик (ревизия " +
              revision +
              ")."
            : "Выбранная версия заменит черновик (ревизия " +
              revision +
              ") и сразу станет доступна ученикам. Текущая публикация останется в истории."}
        </p>
        <TextArea
          label="Комментарий"
          rows={3}
          maxLength={500}
          value={message}
          disabled={busy}
          onChange={(e) => setMessage(e.target.value)}
        />
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={cancel}
            disabled={busy}
          >
            Отмена
          </Button>
          <Button
            className={action}
            type="submit"
            variant={publishing ? "primary" : "danger"}
            loading={busy}
          >
            {publishing ? "Опубликовать" : "Восстановить и опубликовать"}
          </Button>
        </div>
      </form>
    </NativeDialog>
  );
}
