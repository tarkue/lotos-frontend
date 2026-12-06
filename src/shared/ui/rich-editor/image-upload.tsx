"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { UploadFile } from "../upload-file";

export function ImageUpload({
  onInsert,
  onCancel,
}: {
  onInsert: (image: string) => boolean;
  onCancel: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const chooser = useRef<HTMLDivElement>(null);
  const pendingUpload = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    chooser.current?.focus({ preventScroll: true });
    return () => pendingUpload.current?.abort();
  }, []);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (
        !pendingUpload.current &&
        event.target instanceof Node &&
        !panel.current?.contains(event.target)
      )
        onCancel();
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [onCancel]);

  async function upload([file]: File[]) {
    if (!file || pendingUpload.current) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Выберите изображение JPEG, PNG или WebP до 10 МБ.");
      return;
    }
    const request = new AbortController();
    pendingUpload.current = request;
    setUploading(true);
    setError("");
    try {
      const saved = await api.teacher.uploadFile(file, request.signal);
      if (request.signal.aborted) return;
      const url = encodeURI(api.getFile(saved.file_url)).replaceAll(">", "%3E");
      const alt = saved.original_filename.replace(/[\\[\]\r\n]/g, " ");
      if (!onInsert(`![${alt || "Изображение"}](<${url}>)`)) {
        setError("Изображение не помещается в оставшийся объём текста.");
      }
    } catch {
      if (!request.signal.aborted) setError("Не удалось загрузить изображение.");
    } finally {
      pendingUpload.current = null;
      if (!request.signal.aborted) setUploading(false);
    }
  }

  return (
    <div
      ref={panel}
      className="space-y-2"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      <UploadFile
        ref={chooser}
        multiple={false}
        accept="image/jpeg,image/png,image/webp"
        onFilesSelected={upload}
        disabled={uploading}
        formatHint="JPEG, PNG, WebP · до 10 МБ"
        className="h-auto min-h-20 p-3"
      />
      {uploading && <p role="status">Загружаем изображение…</p>}
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
    </div>
  );
}
