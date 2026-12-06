"use client";
import { cn } from "@/src/shared/libs/utils";
import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!fullScreen || !dialog) return;
    const previous = document.activeElement;
    if (!dialog.contains(previous)) dialog.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [fullScreen]);

  if (fullScreen) {
    return (
      <div
        className="fixed inset-0 z-30 grid h-dvh w-full place-items-center bg-modal p-4 backdrop-blur-xs sm:p-6"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <dialog
          ref={dialogRef}
          tabIndex={-1}
          open
          aria-modal="true"
          aria-label={title}
          className="relative m-0 flex h-full max-h-none w-full max-w-5xl min-w-0 overflow-hidden rounded-2xl bg-base shadow-xl sm:rounded-3xl"
          onKeyDown={(event) => {
            if (event.defaultPrevented) return;
            if (event.key === "Escape") {
              event.stopPropagation();
              close();
            }
            if (event.key !== "Tab") return;
            const fields = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                "button, input, textarea, select, a[href], [tabindex]",
              ),
            ).filter(
              (field) =>
                field.tabIndex >= 0 &&
                !field.matches(":disabled") &&
                field.getClientRects().length &&
                !field.closest("[inert]"),
            );
            const boundary = event.shiftKey ? fields.at(0) : fields.at(-1);
            if (
              document.activeElement === boundary ||
              document.activeElement === event.currentTarget
            ) {
              event.preventDefault();
              (event.shiftKey ? fields.at(-1) : fields.at(0))?.focus();
            }
          }}
        >
          {children}
        </dialog>
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center fixed scroll-auto  z-30 snap-y overflow-y-auto overflow-x-hidden top-0 left-0 backdrop-filter backdrop-blur-xs bg-modal w-dvw h-dvh">
      <dialog
        role="dialog"
        aria-modal="true"
        aria-label={title}
        open={true}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          event.stopPropagation();
          close();
        }}
        style={{ maxWidth }}
        className={cn(
          "flex justify-center items-center sticky z-30 bg-transparent top-0 rounded-3xl m-auto px-4 md:px-0",
          maxWidth && `w-full`,
        )}
      >
        <div className="flex justify-center relative w-full">{children}</div>
      </dialog>
      <div
        className="absolute z-20 top-0 left-0 w-full h-full"
        onClick={close}
      ></div>
    </div>
  );
};
