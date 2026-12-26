"use client";
import { cycleDialogFocus } from "./cycle-focus";

import { cn } from "@/src/shared/libs/utils";
import { useLayoutEffect, useRef } from "react";
import { useModal } from "../context/hooks";

export const ModalContainer = ({
  children,
  maxWidth,
  fullScreen,
  title,
  id,
}: {
  children: React.ReactNode;
  id: number;
  fullScreen?: boolean;
  title?: string;
  maxWidth?: `${number}px`;
}) => {
  const { close } = useModal(id);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const isBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return false;
    const bounds = event.currentTarget.getBoundingClientRect();
    return (
      event.clientX < bounds.left ||
      event.clientX >= bounds.right ||
      event.clientY < bounds.top ||
      event.clientY >= bounds.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={title || "Диалог"}
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(event);
        // Keep the active field as the return target of the confirmation dialog.
        if (pressedBackdrop.current) event.preventDefault();
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && isBackdrop(event)) close();
        pressedBackdrop.current = false;
      }}
      style={fullScreen ? undefined : { maxWidth }}
      className={cn(
        "m-auto min-w-0 rounded-3xl backdrop:bg-modal backdrop:backdrop-blur-xs",
        fullScreen
          ? "h-[calc(100dvh-2rem)] w-[calc(100dvw-2rem)] max-w-5xl overflow-hidden bg-base shadow-xl open:flex sm:h-[calc(100dvh-3rem)] sm:w-[calc(100dvw-3rem)]"
          : "max-h-[calc(100dvh-2rem)] max-w-[calc(100dvw-2rem)] overflow-y-auto bg-transparent",
        !fullScreen && maxWidth && "w-[calc(100dvw-2rem)]",
      )}
    >
      {children}
    </dialog>
  );
};
