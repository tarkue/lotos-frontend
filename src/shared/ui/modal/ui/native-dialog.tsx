"use client";

import type { ComponentPropsWithRef } from "react";
import { useDialogBackdrop } from "./use-dialog-backdrop";

type Props = Omit<
  ComponentPropsWithRef<"dialog">,
  "onPointerDown" | "onPointerCancel" | "onClick"
> & {
  onBackdrop?: () => void;
};

export function NativeDialog({ onBackdrop, ...props }: Props) {
  const backdrop = useDialogBackdrop(onBackdrop);
  return <dialog {...props} {...(onBackdrop && backdrop)} />;
}
