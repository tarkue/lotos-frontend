"use client";
import { NativeDialog } from "./native-dialog";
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

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <NativeDialog
      ref={dialogRef}
      aria-label={title || "Диалог"}
      onKeyDown={cycleDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onBackdrop={close}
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
    </NativeDialog>
  );
};
