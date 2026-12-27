"use client";
import { cycleDialogFocus } from "./cycle-focus";

import { useEffect, useRef } from "react";
import { Button } from "../../button";

const actionClass = "min-h-11 max-w-full whitespace-normal wrap-anywhere";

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
      className="m-auto w-[calc(100%-24px)] max-w-lg scroll-py-2 rounded-2xl bg-base p-[16px] wrap-anywhere text-black shadow-xl backdrop:bg-black/35 sm:p-6"
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        finish(onCancel);
      }}
    >
      <h2 className="font-ui text-lg/6 font-semibold hyphens-auto">
        Несохранённые изменения
      </h2>
      <p className="mt-2 text-dark-gray">
        {onSave
          ? "Сохранить изменения перед закрытием?"
          : "Закрыть без сохранения? Введённый текст будет потерян."}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button
          size="small"
          className={actionClass}
          type="button"
          variant="ghost"
          onClick={() => finish(onCancel)}
        >
          Отмена
        </Button>
        <Button
          size="small"
          className={actionClass}
          type="button"
          variant="muted"
          onClick={() => finish(onDiscard)}
        >
          Не сохранять
        </Button>
        {onSave && (
          <Button
            size="small"
            className={actionClass}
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
