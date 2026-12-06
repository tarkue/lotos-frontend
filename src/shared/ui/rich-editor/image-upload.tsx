"use client";

import { useState } from "react";
import { api } from "../../api";
import { Button } from "../button";
import { UploadFile } from "../upload-file";

export function ImageUpload({
  onInsert,
  onCancel,
}: {
  onInsert: (image: string) => boolean;
  onCancel: () => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload() {
    const file = files[0];
    if (!file || uploading) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Выберите изображение JPEG, PNG или WebP до 10 МБ.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const saved = await api.teacher.uploadFile(file);
      const url = encodeURI(api.getFile(saved.file_url)).replaceAll(">", "%3E");
      const alt = saved.original_filename.replace(/[\\[\]\r\n]/g, " ");
      if (!onInsert(`![${alt || "Изображение"}](<${url}>)`)) {
        setError("Изображение не помещается в оставшийся объём текста.");
      }
    } catch {
      setError("Не удалось загрузить изображение.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-base-border p-3">
      <UploadFile
        multiple={false}
        accept="image/jpeg,image/png,image/webp"
        onFilesChange={setFiles}
        disabled={uploading}
        formatHint="JPEG, PNG, WebP · до 10 МБ"
        className="h-auto min-h-20 p-3"
      />
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="small"
          disabled={!files.length || uploading}
          onClick={upload}
        >
          {uploading ? "Загрузка…" : "Вставить изображение"}
        </Button>
        <Button
          type="button"
          size="small"
          variant="muted"
          disabled={uploading}
          onClick={onCancel}
        >
          Отмена
        </Button>
      </div>
    </div>
  );
}
