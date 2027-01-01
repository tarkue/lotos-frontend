"use client";
import { useRef, type MouseEvent, type PointerEvent } from "react";

const isBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
  if (event.target !== event.currentTarget) return false;
  const bounds = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX >= bounds.right ||
    event.clientY < bounds.top ||
    event.clientY >= bounds.bottom
  );
};

export function useDialogBackdrop(close?: () => void) {
  const pressedBackdrop = useRef(false);
  return {
    onPointerDown(event: PointerEvent<HTMLDialogElement>) {
      pressedBackdrop.current = isBackdrop(event);
      // Keep the active field as the return target of the confirmation dialog.
      if (pressedBackdrop.current) event.preventDefault();
    },
    onPointerCancel() {
      pressedBackdrop.current = false;
    },
    onClick(event: MouseEvent<HTMLDialogElement>) {
      const dismiss = pressedBackdrop.current && isBackdrop(event);
      pressedBackdrop.current = false;
      if (dismiss) close?.();
    },
  };
}
