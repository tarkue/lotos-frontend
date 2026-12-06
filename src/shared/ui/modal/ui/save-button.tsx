"use client";

import { useCallback, useContext } from "react";
import { Button } from "../../button";
import type { ButtonProps } from "../../button/props";
import { ModalIdContext } from "../context/context";
import { useModals } from "../context/hooks";

export function ModalSaveButton({
  children = "Сохранить",
  type = "button",
  disabled,
  loading,
  ...props
}: ButtonProps) {
  const id = useContext(ModalIdContext);
  const { setSaveButton, requestClose, dirtyIds } = useModals();

  const register = useCallback(
    (button: HTMLButtonElement | null) => {
      if (id !== null) setSaveButton(id, button);
    },
    [id, setSaveButton],
  );

  return (
    <div className="inline-flex flex-wrap justify-end gap-2">
      {id !== null && dirtyIds.has(id) && (
        <Button
          type="button"
          variant="muted"
          disabled={loading}
          onClick={() => requestClose(id)}
        >
          Отмена
        </Button>
      )}
      <Button
        {...props}
        type={type}
        ref={register}
        disabled={disabled || loading}
        loading={loading}
      >
        {children}
      </Button>
    </div>
  );
}
