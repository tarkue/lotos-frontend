import { useLayoutEffect, useRef } from "react";
import { Button } from "@/src/shared/ui/button";
import { NativeDialog } from "@/src/shared/ui/modal";
import { cycleDialogFocus } from "@/src/shared/ui/modal/ui/cycle-focus";
import { Typography } from "@/src/shared/ui/typography";

export function PreparationDialog({
  close,
  openDraft,
}: {
  close: () => void;
  openDraft: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function proceed() {
    // Restore focus before the navigation guard captures the return target.
    dialog.current?.close();
    close();
    openDraft();
  }

  return (
    <NativeDialog
      ref={dialog}
      aria-labelledby="prepare-version-title"
      aria-describedby="prepare-version-description"
      className="m-auto w-[calc(100dvw-2rem)] max-w-md space-y-4 rounded-2xl bg-base p-4 text-black backdrop:bg-modal backdrop:backdrop-blur-xs"
      onKeyDown={cycleDialogFocus}
      onBackdrop={close}
      onCancel={close}
    >
      <Typography.Title id="prepare-version-title">
        Подготовить версию
      </Typography.Title>
      <p id="prepare-version-description">
        У курса один общий черновик. Сохранённые изменения увидят другие
        редакторы курса. Создать версию и опубликовать её для учеников
        может только администратор.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={close}>
          Отмена
        </Button>
        <Button type="button" onClick={proceed}>
          Открыть черновик
        </Button>
      </div>
    </NativeDialog>
  );
}
