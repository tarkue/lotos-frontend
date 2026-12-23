"use client";

import { useEffect, useRef } from "react";
import { Button } from "../../button";
import { Typography } from "../../typography";

export function UnsavedChangesDialog({
  canSave,
  onCancel,
  onDiscard,
  onSave,
}: {
  canSave: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  function finish(action: () => void) {
    dialog.current?.close();
    action();
  }

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-label="Несохранённые изменения"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-base p-5 text-black shadow-xl backdrop:bg-black/35 sm:p-6"
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const buttons =
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            "button:enabled",
          );
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.target !== (event.shiftKey ? first : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }}
      onCancel={(event) => {
        event.preventDefault();
        finish(onCancel);
      }}
    >
      <Typography.Subtitle>Несохранённые изменения</Typography.Subtitle>
      <p className="mt-2 text-dark-gray">
        {onSave
          ? "Сохранить изменения перед закрытием?"
          : "Закрыть без сохранения? Введённый текст будет потерян."}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => finish(onCancel)}>
          Отмена
        </Button>
        <Button type="button" variant="muted" onClick={() => finish(onDiscard)}>
          Не сохранять
        </Button>
        {onSave && (
          <Button
            type="button"
            variant="primary"
            disabled={!canSave}
            onClick={() => finish(onSave)}
          >
            Сохранить
          </Button>
        )}
      </div>
    </dialog>
  );
}
