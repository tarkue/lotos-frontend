"use client";
import {
  forwardRef,
  useId,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { InputProps } from "../input/props";
import { Typography } from "../typography";
import { cn } from "../../libs/utils";
import { Button } from "../button";
import { Icon } from "../icon";

export interface UploadFileProps extends Omit<InputProps, "type" | "size" | "labelSurface"> {
  onFilesChange?: (files: File[]) => void;
  onFilesSelected?: (files: File[]) => void;
  /** A controlled form can own the error and clear it on reset. */
  onFilesRejected?: (message: string) => void;
  accept?: string;
  multiple?: boolean;
  maxSize?: number;
  formatHint?: string;
  initialFiles?: File[];
}

function attachmentName(name: string) {
  // Keep a distinguishing number and extension together when a long name wraps.
  const suffix = /\d*\.[^.]+$/.exec(name);
  if (!suffix) return name;
  return (
    <>
      {name.slice(0, suffix.index)}
      <span className="inline-block w-max max-w-full align-top">{suffix[0]}</span>
    </>
  );
}

export const UploadFile = forwardRef<HTMLDivElement, UploadFileProps>(
  (
    {
      className,
      isValid,
      onFilesChange,
      onFilesSelected,
      onFilesRejected,
      disabled,
      accept,
      multiple = true,
      maxSize,
      formatHint,
      initialFiles,
      ...props
    },
    ref,
  ) => {
    const [files, setFiles] = useState<File[]>(initialFiles ?? []);
    const [isDragging, setIsDragging] = useState(false);
    const hintId = useId();
    const inputRef = useRef<HTMLInputElement>(null);

    const [error, setError] = useState("");
    const validateFile = useCallback(
      (file: File) => {
        if (maxSize && file.size > maxSize) {
          return false;
        }
        if (accept) {
          return accept
            .toLowerCase()
            .split(",")
            .some((value) => {
              const type = value.trim();
              if (type.startsWith("."))
                return file.name.toLowerCase().endsWith(type);
              return type.endsWith("/*")
                ? file.type.startsWith(type.slice(0, -1))
                : file.type === type;
            });
        }
        return true;
      },
      [accept, maxSize],
    );

    const handleFiles = useCallback(
      (newFiles: FileList | File[]) => {
        if (disabled) return;
        const validFiles = Array.from(newFiles).filter(validateFile);
        const tooMany = !multiple && newFiles.length > 1;
        if (tooMany || validFiles.length !== newFiles.length) {
          // При отклонённой замене нельзя отправить предыдущий локальный файл.
          if (!multiple) setFiles([]);
          return (onFilesRejected ?? setError)(
            tooMany ? "Выберите один файл." : "Проверьте формат и размер файлов.",
          );
        }
        setError("");
        if (onFilesSelected) {
          onFilesSelected(validFiles);
          return;
        }
        setFiles((prevFiles) => {
          const updatedFiles = multiple
            ? [...prevFiles, ...validFiles]
            : validFiles;
          return updatedFiles;
        });
      },
      [disabled, multiple, onFilesRejected, onFilesSelected, validateFile],
    );

    const removeFile = useCallback((index: number) => {
      setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index));
    }, []);

    const handleDrop = useCallback(
      (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          handleFiles(e.dataTransfer.files);
        }
      },
      [handleFiles],
    );

    const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(
      (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
      },
      [],
    );

    const handleClick = useCallback(() => {
      inputRef.current?.click();
    }, []);

    const handleInputChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) {
          handleFiles(e.target.files);
        }
        e.target.value = "";
      },
      [handleFiles],
    );

    const handlePaste = useCallback(
      (e: React.ClipboardEvent<HTMLDivElement>) => {
        const pastedFiles = e.clipboardData.files;
        if (pastedFiles?.length) {
          handleFiles(pastedFiles);
        }
      },
      [handleFiles],
    );

    useEffect(() => {
      onFilesChange?.(files);
    }, [files, onFilesChange]);

    return (
      <div className="flex min-w-0 flex-col gap-3 w-full">
        <div
          className={cn(
            "flex flex-col gap-1 items-center justify-center border-base-border p-3 text-center focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 hover:border-primary rounded-xl bg-base-raised relative border border-dashed cursor-pointer transition-colors",
            isDragging && "bg-base-primary/10 border-base-primary",
            isValid === false && "border-error",
            className,
          )}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          aria-label="Выбрать файл"
          aria-describedby={hintId}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleClick();
            }
          }}
          onPaste={handlePaste}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleClick}
          ref={ref}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={accept}
            multiple={multiple}
            disabled={disabled}
            onChange={handleInputChange}
            {...props}
          />
          <span className="py-2.5 font-semibold text-primary">
            Выбрать файл
            <span className="hidden sm:inline font-normal text-dark-gray">
              {" "}
              или перетащите сюда
            </span>
          </span>
          <span
            id={hintId}
            className="text-sm text-dark-gray text-balance [overflow-wrap:anywhere]"
          >
            {formatHint ?? (accept && `Допустимые форматы: ${accept}`)}
          </span>
        </div>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {files.length > 0 && (
          <div className="flex flex-col w-full">
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className={cn(
                  "flex items-center bg-base-white rounded px-0",
                  multiple && "@container py-1",
                )}
              >
                <div
                  className={cn(
                    "items-center text-dark-gray",
                    multiple
                      ? "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 @md:flex"
                      : "flex gap-2 overflow-hidden",
                  )}
                >
                  <Icon glyph="file" size="20" color="dark-gray" />
                  <Typography.Caption
                    className={cn(
                      "text-black",
                      multiple
                        ? "min-w-0 [overflow-wrap:anywhere]"
                        : "truncate",
                    )}
                  >
                    {multiple ? attachmentName(file.name) : file.name}
                  </Typography.Caption>
                  <Typography.Caption className="col-start-2 text-light-gray whitespace-nowrap">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </Typography.Caption>
                </div>
                <Button
                  type="button"
                  aria-label={`Удалить ${file.name}`}
                  onClick={() => removeFile(index)}
                  variant="ghost"
                  size="small"
                  className="shrink-0 any-pointer-coarse:size-11"
                >
                  <Icon glyph="close" size="20" color="black" />
                </Button>
              </div>
            ))}
            <Typography.Caption className="text-light-gray pt-2">
              Выбрано файлов: {files.length}
            </Typography.Caption>
          </div>
        )}
      </div>
    );
  },
);
UploadFile.displayName = "UploadFile";
