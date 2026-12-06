"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/src/shared/libs/utils";
import { api } from "../../api";
import { Button } from "../button";
import { Icon } from "../icon";
import { TextArea } from "../textarea";
import { UploadFile } from "../upload-file";
import { MarkdownContent } from "../markdown-content";
import { h5pSource } from "../markdown-content/h5p-value";
import { visualLineBreak } from "../markdown-content/line-breaks";
import { H5pEditor } from "./h5p-editor";
import { blocks, inlineFormats, type Format } from "./commands";

import { BlockSuggestions, BlockTypeSelect } from "./block-picker";

const formatLabels = ["B", "I", "Ссылка", "Σ"];

export interface RichEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  rows?: number;
  allowH5p?: boolean;
  maxLength?: number;
  compact?: boolean;
}

export function MarkdownField({
  value,
  onChange,
  label,
  rows = 6,
  allowH5p = false,
  maxLength,
  navigation,
  focusOnMount,
  compact = false,
  inline = false,
  onSplit,
  initialPanel,
}: RichEditorProps & {
  navigation?: ReactNode;
  focusOnMount?: boolean;
  inline?: boolean;
  onSplit?: (before: string, after: string) => boolean;
  initialPanel?: "image" | "h5p";
}) {
  const suggestionsId = useId();
  const source = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [tools, setTools] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  const toolsId = useId();
  const [panel, setPanel] = useState<"image" | "h5p" | null>(
    initialPanel ?? null,
  );
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [slash, setSlash] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [activeOption, setActiveOption] = useState(0);
  const insertion = useRef<{
    start: number;
    end: number;
    trigger: string;
  } | null>(null);

  function trackSlash(field: HTMLTextAreaElement) {
    const caret = field.selectionStart;
    const beforeCaret = field.value.slice(0, caret);
    const command = beforeCaret.match(/(?:^|\n)\/([^\n/]{0,48})$/);
    const codeFences = beforeCaret.match(/^ {0,3}(?:`{3,}|~{3,})/gm);
    setSlash(
      command &&
        (codeFences?.length ?? 0) % 2 === 0 &&
        caret === field.selectionEnd
        ? {
            start: caret - command[1].length - 1,
            end: caret,
            query: command[1],
          }
        : null,
    );
    setActiveOption(0);
  }

  function finishSlash(command: () => void) {
    const field = source.current;
    if (!field || !slash) return;
    const { start, end } = slash;
    insertion.current = { start, end, trigger: field.value.slice(start, end) };
    setSlash(null);
    command();
  }

  function insert(format: Omit<Format, "label">, replaceSelection = false) {
    const field = source.current;
    if (!field) return;
    // Read the current draft and cursor even after an asynchronous upload.
    const draft = field.value;
    const saved = insertion.current;
    const commandRange =
      saved && draft.slice(saved.start, saved.end) === saved.trigger
        ? saved
        : null;
    const start = commandRange?.start ?? field.selectionStart;
    const end = commandRange?.end ?? field.selectionEnd;
    const text =
      (!replaceSelection && !commandRange && draft.slice(start, end)) ||
      format.sample;
    const prefix = draft.slice(0, start);
    const suffix = draft.slice(end);
    const before =
      (format.block && prefix
        ? prefix.endsWith("\n\n")
          ? ""
          : prefix.endsWith("\n")
            ? "\n"
            : "\n\n"
        : "") + format.before;
    const after =
      (format.after || "") +
      (format.block && suffix && !suffix.startsWith("\n\n")
        ? suffix.startsWith("\n")
          ? "\n"
          : "\n\n"
        : "");
    const next =
      draft.slice(0, start) + before + text + after + draft.slice(end);
    if (maxLength !== undefined && next.length > maxLength) {
      setError(`Максимальная длина — ${maxLength} символов.`);
      return;
    }
    onChange(next);
    insertion.current = null;
    setSlash(null);
    setPanel(null);
    setError("");
    setTools(false);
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
    setPanel(next);
  }

  const blockCommands = [
    ...blocks.map((block) => ({
      label: block.label,
      select: () => insert({ ...block, block: true }),
    })),
    { label: "Изображение", select: () => openPanel("image") },
    ...(allowH5p
      ? [{ label: "Упражнение H5P", select: () => openPanel("h5p") }]
      : []),
  ];

  const suggestions = slash
    ? blockCommands
        .filter(({ label }) =>
          label.toLowerCase().includes(slash.query.trim().toLowerCase()),
        )
        .map(({ label, select }) => ({
          label,
          select: () => finishSlash(select),
        }))
    : [];

  function selectFromToolbar(select: () => void) {
    insertion.current = null;
    setSlash(null);
    select();
  }

  const toolbarFormats = inlineFormats.map((format, index) => (
    <Button
      key={format.label}
      type="button"
      variant="ghost"
      size="small"
      disabled={uploading}
      aria-label={format.label}
      title={format.label}
      className="rounded-md hover:bg-base-raised"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => selectFromToolbar(() => insert(format))}
    >
      {formatLabels[index]}
    </Button>
  ));

  const picker = (
    <BlockTypeSelect
      commands={blockCommands.map(({ label, select }) => ({
        label,
        select: () => {
          setTools(false);
          selectFromToolbar(select);
        },
      }))}
      disabled={uploading}
    />
  );

  return (
    <section
      aria-label={label}
      className={cn(
        "min-w-0 w-full text-black",
        !inline && "rounded-xl border border-base-border bg-base",
      )}
    >
      {!inline && (
        <div className="flex flex-wrap gap-1 items-center justify-between border-b border-base-border p-2">
          {!compact && <strong className="px-1 text-sm">{label}</strong>}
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
      )}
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
          {!inline && !compact && (
            <div className="flex flex-wrap items-center gap-1 bg-base-raised p-2">
              {picker}
              {toolbarFormats}
            </div>
          )}
          {(panel === "image" || panel === "h5p") && (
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
                <H5pEditor
                  applyLabel="Вставить упражнение"
                  onCancel={() => {
                    insertion.current = null;
                    setPanel(null);
                    source.current?.focus();
                  }}
                  onApply={(activity) =>
                    insert(
                      {
                        before: "```h5p\n",
                        sample: h5pSource(activity),
                        after: "\n```",
                        block: true,
                      },
                      true,
                    )
                  }
                />
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="px-3 py-1 text-sm text-red">
              {error}
            </p>
          )}
          <div className={cn("relative", inline && "flex items-start gap-1")}>
            {inline && (
              <div className="relative shrink-0">
                <Button
                  type="button"
                  size="small"
                  variant="ghost"
                  aria-label="Добавить элемент"
                  aria-expanded={tools}
                  aria-controls={tools ? toolsId : undefined}
                  disabled={uploading}
                  className="h-9 w-9 rounded-md hover:bg-base-raised"
                  onClick={() => {
                    setSlash(null);
                    setTools(!tools);
                  }}
                >
                  <Icon glyph="add" size="16" color="dark-gray" />
                </Button>
                {tools && (
                  <div
                    id={toolsId}
                    className="absolute top-full left-0 z-20 w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-base-border bg-base p-2 shadow-md"
                  >
                    {picker}
                  </div>
                )}
              </div>
            )}
            <div className="relative min-w-0 flex-1">
              <TextArea
                autoFocus={focusOnMount}
                textareaRef={source}
                aria-label={label}
                aria-controls={slash ? suggestionsId : undefined}
                aria-activedescendant={
                  slash && suggestions.length
                    ? `${suggestionsId}-${activeOption}`
                    : undefined
                }
                value={value}
                onChange={(event) => {
                  insertion.current = null;
                  onChange(event.currentTarget.value);
                  if (!uploading) trackSlash(event.currentTarget);
                }}
                onClick={() => {
                  setSlash(null);
                  setTools(false);
                }}
                onSelect={(event) => {
                  const { selectionStart, selectionEnd } = event.currentTarget;
                  setHasSelection(selectionStart !== selectionEnd);
                }}
                onBlur={() => {
                  setSlash(null);
                  setHasSelection(false);
                }}
                rows={rows}
                maxLength={maxLength}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.defaultPrevented)
                    return;
                  if (
                    inline &&
                    event.key === "Enter" &&
                    event.shiftKey &&
                    !event.altKey
                  ) {
                    event.preventDefault();
                    setSlash(null);
                    const field = event.currentTarget;
                    const { selectionStart, selectionEnd } = field;
                    const token = /^ {0,3}(?:`{3,}|~{3,}|\$\$)/.test(value)
                      ? "\n"
                      : visualLineBreak;
                    const next =
                      value.slice(0, selectionStart) +
                      token +
                      value.slice(selectionEnd);
                    if (maxLength !== undefined && next.length > maxLength)
                      return;
                    onChange(next);
                    requestAnimationFrame(() =>
                      field.setSelectionRange(
                        selectionStart + token.length,
                        selectionStart + token.length,
                      ),
                    );
                    return;
                  }
                  if (!slash) {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.altKey &&
                      !panel &&
                      !uploading &&
                      onSplit &&
                      !/^ {0,3}(?:`{3,}|~{3,}|\$\$|\||[-*+] |\d+[.)] )/m.test(
                        value,
                      )
                    ) {
                      const { selectionStart, selectionEnd } =
                        event.currentTarget;
                      if (
                        onSplit(
                          value.slice(0, selectionStart),
                          value.slice(selectionEnd),
                        )
                      )
                        event.preventDefault();
                    }
                    return;
                  }
                  if (
                    event.key === "Escape" ||
                    event.key === "ArrowLeft" ||
                    event.key === "ArrowRight"
                  ) {
                    setSlash(null);
                    if (event.key === "Escape") event.stopPropagation();
                  } else if (
                    (event.key === "ArrowDown" || event.key === "ArrowUp") &&
                    suggestions.length > 0
                  ) {
                    event.preventDefault();
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    setActiveOption(
                      (index) =>
                        (index + step + suggestions.length) %
                        suggestions.length,
                    );
                  } else if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    suggestions[activeOption]
                  ) {
                    event.preventDefault();
                    suggestions[activeOption].select();
                  }
                }}
                placeholder="Напишите текст или нажмите /"
                className={cn(
                  "focus-within:ring-1 focus-within:ring-inset focus-within:ring-primary",
                  inline
                    ? "min-h-9 rounded-md bg-transparent px-2 py-1 [&_textarea]:field-sizing-content [&_textarea]:min-h-7 [&_textarea]:max-h-64 [&_textarea]:font-normal [&_textarea]:leading-7"
                    : "rounded-t-none [&_textarea]:resize-y",
                  inline &&
                    value.startsWith("```") &&
                    "bg-base-raised [&_textarea]:font-mono",
                )}
              />
              {slash && (
                <BlockSuggestions
                  id={suggestionsId}
                  commands={suggestions}
                  active={activeOption}
                  onHighlight={setActiveOption}
                />
              )}
              {inline && hasSelection && !slash && !tools && !uploading && (
                <div className="absolute bottom-full left-0 z-20 mb-1 flex flex-wrap gap-1 rounded-lg border border-base-border bg-base p-1 shadow-md">
                  {toolbarFormats}
                </div>
              )}
            </div>
            {inline && navigation}
          </div>
        </>
      )}
    </section>
  );
}
