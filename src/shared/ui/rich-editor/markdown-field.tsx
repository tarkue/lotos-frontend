"use client";

import { useRef, useState, type ReactNode } from "react";
import { Bold, Italic, Link2, Sigma, ImagePlus } from "lucide-react";
import { api } from "../../api";
import { Button } from "../button";
import { UploadFile } from "../upload-file";
import { MarkdownContent } from "../markdown-content";
import { activityIdPattern } from "../markdown-content/activity-id";
import { blocks, inlineFormats, type Format } from "./commands";

const icons = [Bold, Italic, Link2, Sigma];

export interface RichEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  rows?: number;
  allowH5p?: boolean;
  maxLength?: number;
}

export function MarkdownField({
  value,
  onChange,
  label,
  rows = 6,
  allowH5p = false,
  maxLength,
  navigation,
}: RichEditorProps & { navigation?: ReactNode }) {
  const source = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [panel, setPanel] = useState<"image" | "h5p" | null>(null);
  const [activity, setActivity] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function insert(format: Omit<Format, "label">, replaceSelection = false) {
    const field = source.current;
    if (!field) return;
    // Read the current draft and cursor even after an asynchronous upload.
    const { selectionStart: start, selectionEnd: end, value: draft } = field;
    const text =
      (!replaceSelection && draft.slice(start, end)) || format.sample;
    const before = (format.block && start > 0 ? "\n\n" : "") + format.before;
    const after = (format.after || "") + (format.block ? "\n\n" : "");
    const next =
      draft.slice(0, start) + before + text + after + draft.slice(end);
    if (maxLength !== undefined && next.length > maxLength) {
      setError(`Максимальная длина — ${maxLength} символов.`);
      return;
    }
    onChange(next);
    setPanel(null);
    setError("");
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(
        start + before.length,
        start + before.length + text.length,
      );
    });
  }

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
    try {
      const saved = await api.teacher.uploadFile(file);
      const url = api.getFile(saved.file_url);
      const alt = saved.original_filename.replace(/[\\[\]\r\n]/g, " ");
      insert(
        {
          before: "![",
          sample: alt || "Изображение",
          after: `](<${encodeURI(url).replaceAll(">", "%3E")}>)`,
          block: true,
        },
        true,
      );
    } catch {
      setError("Не удалось загрузить изображение. Можно повторить попытку.");
    } finally {
      setUploading(false);
    }
  }

  function openPanel(next: typeof panel) {
    setError("");
    setFiles([]);
    setActivity("");
    setPanel(next);
  }

  return (
    <section
      aria-label={label}
      className="min-w-0 w-full rounded-xl border border-base-border bg-white text-black"
    >
      <div className="flex flex-wrap gap-1 items-center justify-between border-b border-base-border p-2">
        <strong className="px-1 text-sm">{label}</strong>
        {navigation}
        <Button
          type="button"
          size="small"
          variant="ghost"
          aria-pressed={preview}
          disabled={uploading}
          onClick={() => {
            openPanel(null);
            setPreview(!preview);
          }}
        >
          {preview ? "К тексту" : "Предпросмотр"}
        </Button>
      </div>
      {preview ? (
        <div className="min-h-16 p-3">
          {value ? (
            <MarkdownContent content={value} allowH5p={allowH5p} />
          ) : (
            <p className="text-sm text-dark-gray">
              Здесь появится содержимое поля.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1 items-center bg-base-raised p-2">
            <select
              aria-label="Вставить блок"
              value=""
              disabled={uploading}
              className="w-28 max-w-full min-w-0 rounded-md border border-base-border bg-white px-2 py-1.5 text-sm"
              onChange={(e) => {
                if (e.target.value === "h5p") openPanel("h5p");
                else insert({ ...blocks[Number(e.target.value)], block: true });
              }}
            >
              <option value="" disabled>
                ＋ Блок
              </option>
              {blocks.map((block, i) => (
                <option key={block.label} value={i}>
                  {block.label}
                </option>
              ))}
              {allowH5p && <option value="h5p">Упражнение H5P</option>}
            </select>
            {inlineFormats.map((format, i) => {
              const Icon = icons[i];
              return (
                <Button
                  key={format.label}
                  type="button"
                  variant="ghost"
                  size="small"
                  disabled={uploading}
                  aria-label={format.label}
                  title={format.label}
                  onClick={() => insert(format)}
                >
                  <Icon size={16} />
                </Button>
              );
            })}
            <Button
              type="button"
              variant="ghost"
              size="small"
              disabled={uploading}
              aria-label="Добавить изображение"
              title="Добавить изображение"
              onClick={() => openPanel(panel === "image" ? null : "image")}
            >
              <ImagePlus size={16} />
            </Button>
          </div>
          {panel && (
            <div className="space-y-2 border-b border-base-border p-3">
              {panel === "image" ? (
                <>
                  <UploadFile
                    multiple={false}
                    accept="image/jpeg,image/png,image/webp"
                    onFilesChange={setFiles}
                    disabled={uploading}
                    className="h-auto min-h-20 p-3"
                  />
                  <Button
                    type="button"
                    size="small"
                    disabled={!files.length || uploading}
                    onClick={upload}
                  >
                    {uploading ? "Загрузка…" : "Вставить изображение"}
                  </Button>
                </>
              ) : (
                <>
                  <label className="block text-sm">
                    Идентификатор опубликованного упражнения
                    <input
                      placeholder="например, fractions"
                      className="mt-1 block w-full rounded-md border border-base-border p-2"
                      value={activity}
                      onChange={(e) => setActivity(e.target.value)}
                    />
                  </label>
                  <Button
                    type="button"
                    size="small"
                    disabled={!activityIdPattern.test(activity)}
                    onClick={() =>
                      insert(
                        {
                          before: "```h5p\n",
                          sample: activity,
                          after: "\n```",
                          block: true,
                        },
                        true,
                      )
                    }
                  >
                    Вставить упражнение
                  </Button>
                </>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="px-3 py-1 text-sm text-red">
              {error}
            </p>
          )}
          <textarea
            ref={source}
            aria-label={label}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={rows}
            maxLength={maxLength}
            placeholder="Введите текст или добавьте блок…"
            className="block min-h-12 w-full resize-y rounded-b-xl p-3 text-base text-black placeholder:text-light-gray focus:outline-primary"
          />
        </>
      )}
    </section>
  );
}
