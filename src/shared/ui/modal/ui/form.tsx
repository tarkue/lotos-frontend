"use client";
import { cn } from "@/src/shared/libs/utils";
import { Typography } from "../../typography";
import { useModal } from "../context/hooks";
import { DefaultFormModalProps } from "../models/form-modal-props";
import { CloseModal } from "./close";

export const DefaultFormModal = ({
  id,
  title,
  description,
  className,
  fields,
  buttons,
  fullScreen,
  scrollContent = true,
}: DefaultFormModalProps) => {
  const { close, busy } = useModal(id);

  if (fullScreen) {
    return (
      <div className={cn("flex min-h-0 w-full flex-col bg-base", className)}>
        <div className="shrink-0 border-b border-base-border">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
            <Typography.Subtitle>{title}</Typography.Subtitle>
            <CloseModal disabled={busy} close={close} />
          </div>
        </div>
        {scrollContent ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-4 sm:px-6 sm:py-8">
              {description && <Typography.Body>{description}</Typography.Body>}
              {fields}
              {buttons}
            </div>
          </div>
        ) : (
          fields
        )}
      </div>
    );
  }

  return (
    <div
      className={cn("flex flex-col gap-3 p-5 bg-white rounded-3xl", className)}
    >
      <div className="flex w-full items-center">
        {title && (
          <Typography.Subtitle className="w-full">{title}</Typography.Subtitle>
        )}
        <CloseModal disabled={busy} close={close} />
      </div>
      {description && (
        <Typography.Body className="w-full text-base-500">
          {description}
        </Typography.Body>
      )}
      {fields}
      {buttons && (
        <div className="flex w-full items-center gap-6">{buttons}</div>
      )}
    </div>
  );
};
