"use client";

import { useRef, type ComponentPropsWithRef } from "react";

type Props = Omit<
  ComponentPropsWithRef<"dialog">,
  "onPointerDown" | "onClick"
> & {
  onBackdrop: () => void;
};

export function NativeDialog({ onBackdrop, ...props }: Props) {
  const pressedBackdrop = useRef(false);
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
      {...props}
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(event);
        // Keep the active field as the return target of the confirmation dialog.
        if (pressedBackdrop.current) event.preventDefault();
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && isBackdrop(event)) onBackdrop();
        pressedBackdrop.current = false;
      }}
    />
  );
}
