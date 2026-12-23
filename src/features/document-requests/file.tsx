"use client";

import { isAxiosError } from "axios";
import { useMutation } from "@tanstack/react-query";
import { UploadFile } from "@/src/shared/ui/upload-file";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";

export class OfflineDocumentError extends Error {
  constructor() {
    super("Нет подключения. Проверьте сеть и повторите отправку.");
  }
}

export function errorMessage(error: unknown) {
  if (error instanceof OfflineDocumentError) return error.message;
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.response?.status === 401) return "Войдите в аккаунт ещё раз";
    if (error.response?.status === 403) return "Доступ к документу закрыт";
  }
  return "Не удалось выполнить действие. Попробуйте ещё раз.";
}

export function PdfPicker({
  disabled,
  files,
  onChange,
}: {
  disabled?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const error = pdfError(files);
  return (
    <>
      <UploadFile
        disabled={disabled}
        accept=".pdf,application/pdf"
        formatHint="Один PDF до 10 МиБ"
        multiple={false}
        onFilesChange={onChange}
        className="text-center px-3 min-h-32 gap-1"
      />
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
    </>
  );
}

export function pdfError(files: File[]) {
  if (files.length > 1) return "Выберите один файл";
  const file = files[0];
  if (
    file &&
    (!file.name.toLowerCase().endsWith(".pdf") ||
      !file.size ||
      file.size > 10 * 1024 * 1024)
  )
    return "Выберите непустой PDF до 10 МиБ";
  return null;
}

export function DownloadPdf({
  load,
  name,
  children,
  iconOnly = false,
}: {
  load: () => Promise<Blob>;
  name: string;
  children: string;
  iconOnly?: boolean;
}) {
  const download = useMutation({
    mutationFn: async () => {
      const blob = await load();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  return (
    <div>
      <Button
        type="button"
        variant="muted"
        size={iconOnly ? "none" : "default"}
        className={iconOnly ? "size-11 rounded-lg" : undefined}
        aria-label={iconOnly ? children : undefined}
        title={iconOnly ? children : undefined}
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        <Icon glyph="download" size="20" color="black" />
        {!iconOnly && children}
      </Button>
      {download.isError && (
        <p role="alert" className="mt-2 text-sm text-red wrap-anywhere">
          {errorMessage(download.error)}
        </p>
      )}
    </div>
  );
}
