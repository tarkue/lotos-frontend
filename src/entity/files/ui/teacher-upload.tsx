"use client";
import { useEffect, useRef, useState } from "react";
import { FileImage } from "@/src/shared/ui/private-file";
import { Icon } from "@/src/shared/ui/icon";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import {
  uploadFailure,
  storageQuota,
  Upload,
  type StorageQuota,
} from "@/src/shared/api/upload";
import type { FileResponseDTO } from "@/src/shared/api/dto/teacher.dto";
import {
  UploadFile,
  type UploadFileProps,
  TransferRow,
  type Transfer,
} from "@/src/shared/ui/upload-file";

function size(bytes: number) {
  const [unit, divisor] =
    bytes < 1024
      ? (["Б", 1] as const)
      : bytes < 1048576
        ? (["КиБ", 1024] as const)
        : (["МиБ", 1048576] as const);
  return (
    <span className="whitespace-nowrap">
      {(Math.floor((bytes * 100) / divisor) / 100).toLocaleString("ru-RU", {
        useGrouping: false,
      })}{" "}
      {unit}
    </span>
  );
}

export function Quota({ quota }: { quota: StorageQuota }) {
  return (
    <p role="status" className="text-sm text-dark-gray">
      Доступно {size(quota.available_bytes)} из {size(quota.limit_bytes)}
      {quota.reserved_bytes > 0 && (
        <> · резерв {size(quota.reserved_bytes)} уже учтён</>
      )}
    </p>
  );
}

type Props = Pick<
  UploadFileProps,
  "accept" | "formatHint" | "multiple" | "maxSize"
> & {
  pickerRef?: React.Ref<HTMLDivElement>;
  onUploaded: (saved: FileResponseDTO, file: File) => void;
  onBusy: (value: boolean) => void;
};

function TeacherUpload({ onUploaded, onBusy, pickerRef, ...props }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [quota, setQuota] = useState<StorageQuota | null>();
  const [transfer, setTransfer] = useState<Transfer>();

  const [revision, refresh] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const queue = useRef<Upload[]>([]);
  const active = useRef<AbortController | null>(null);
  const pending = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let live = true;
    storageQuota().then(
      (data) => {
        if (live) setQuota(data);
      },
      () => {
        if (live) setQuota(null);
      },
    );
    return () => {
      live = false;
    };
  }, [revision]);
  useEffect(() => {
    let leaving = false;
    const leave = () => {
      leaving = true;
    };
    const restore = () => {
      leaving = false;
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      const item = queue.current[0];
      active.current?.abort();
      // A dismissed dialog abandons the reservation. Keep it on navigation/reload.
      if (item && !leaving)
        void pending.current
          ?.then(() => item.cancel())
          .catch(() => {
            // Session storage keeps the id for recovery after network failure.
          });
    };
  }, []);

  const phase = transfer?.phase;
  useEffect(() => {
    if (
      (document.activeElement === document.body && (phase || revision)) ||
      (phase === "Загрузка" &&
        container.current?.contains(document.activeElement))
    ) {
      container.current
        ?.querySelector<HTMLElement>('button, [role="button"]')
        ?.focus();
    }
  }, [phase, revision]);
  function next() {
    queue.current.shift();
    refresh((n) => n + 1);
    if (queue.current.length) start();
    else {
      setTransfer(undefined);
      onBusy(false);
    }
  }

  function start() {
    setWaiting(queue.current.length - 1);
    const upload = queue.current[0];
    const request = new AbortController();
    active.current = request;
    setTransfer({ name: upload.file.name, phase: "Подготовка", percent: 0 });
    let first = true;
    pending.current = upload
      .run(
        request.signal,
        (percent) => {
          if (first) {
            first = false;
            refresh((n) => n + 1);
          }
          setTransfer({ name: upload.file.name, phase: "Загрузка", percent });
        },
        () =>
          setTransfer({
            name: upload.file.name,
            phase: "Проверка",
            percent: 100,
          }),
      )
      .then((saved) => {
        if (request.signal.aborted) return;
        onUploaded(saved, upload.file);

        next();
      })
      .catch((error) => {
        if (!request.signal.aborted) {
          refresh((n) => n + 1);
          setTransfer(
            (old) =>
              old && { ...old, phase: "Ошибка", ...uploadFailure(error) },
          );
        }
      });
  }

  async function cancel() {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setTransfer(
      (old) =>
        old && { ...old, phase: "Отмена", error: undefined, retry: false },
    );
    await pending.current;
    try {
      const upload = queue.current[0];
      const saved = await upload.cancel();
      if (!request.signal.aborted) {
        if (saved) onUploaded(saved, upload.file);
        next();
      }
    } catch {
      if (!request.signal.aborted)
        setTransfer(
          (old) =>
            old && {
              ...old,
              phase: "Ошибка",
              cancelFailed: true,
              error: "Не удалось отменить. Повторите отмену.",
            },
        );
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {quota ? (
        <Quota quota={quota} />
      ) : quota === null ? (
        <div className="flex flex-wrap gap-2 items-center">
          <p role="status" className="text-sm">
            Не удалось узнать доступное место
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setQuota(undefined);
              refresh((n) => n + 1);
            }}
          >
            Обновить квоту
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm">
          Проверяем доступное место…
        </p>
      )}
      <div ref={container} className="grid min-w-0 gap-2">
        {transfer ? (
          <>
            <TransferRow
              transfer={transfer}
              cancel={cancel}
              toggle={() => {
                if (transfer.phase === "Загрузка") {
                  active.current?.abort();
                  setTransfer({ ...transfer, phase: "На паузе" });
                } else start();
              }}
            />
            {waiting > 0 && <p>В очереди ещё {waiting}</p>}
          </>
        ) : (
          <UploadFile
            ref={pickerRef}
            {...props}
            onFilesSelected={(files) => {
              if (!files.length || queue.current.length) return;
              queue.current = files.map((file) => new Upload(file));
              onBusy(true);
              start();
            }}
          />
        )}
      </div>
    </div>
  );
}

export type Attachment = { id: number; name: string };
export function addAttachment(items: Attachment[], item: Attachment) {
  return items.some((f) => f.id === item.id) ? items : [...items, item];
}
export function AttachmentList({
  files,
  onRemove,
  video = false,
}: {
  files: Attachment[];
  onRemove: (id: number) => void;
  video?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-base font-medium">
        {video ? "Видео:" : "Список загруженных материалов:"}
      </span>
      {files.length > 0 && (
        <div className="flex flex-col gap-2">
          {files.map((file, index) => (
            <div
              key={file.id}
              className="flex items-center justify-between p-2 bg-base-100 rounded"
            >
              <Typography.Caption className="min-w-0 break-all text-sm text-black">
                {!video && `${index + 1}. `}
                {file.name}
              </Typography.Caption>
              <Button
                type="button"
                variant="ghost"
                size="none"
                className="size-11 shrink-0 rounded-lg hover:bg-base-sunken"
                aria-label={`Удалить ${file.name}`}
                onClick={() => onRemove(file.id)}
              >
                <Icon glyph="close" size="24" color="black" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LessonUpload({
  video = false,
  onBusy,
  onAdd,
}: {
  video?: boolean;
  onBusy: Props["onBusy"];
  onAdd: (item: Attachment) => void;
}) {
  return (
    <TeacherUpload
      onBusy={onBusy}
      onUploaded={(saved, file) => onAdd({ id: saved.id, name: file.name })}
      accept={video ? ".mp4,.mov,.avi,.webm" : ".pptx,.pdf"}
      formatHint={video ? "MP4, MOV, AVI или WebM" : "PPTX или PDF"}
      multiple={!video}
    />
  );
}

export const coverFileOptions = {
  multiple: false,
  formatHint: "JPEG, PNG или WebP до 10 МиБ",
  accept: "image/jpeg,image/png,image/webp",
  maxSize: 10 * 1024 * 1024,
};

export function CoverUpload({
  initial,
  onBusy,
  onChange,
}: {
  initial?: string | null;
  onBusy: Props["onBusy"];
  onChange: (url: string) => void;
}) {
  const [selected, setSelected] = useState(
    initial ? { url: initial, label: "Текущая обложка" } : null,
  );
  const picker = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <TeacherUpload
        pickerRef={picker}
        onBusy={(value) => {
          setBusy(value);
          onBusy(value);
        }}
        onUploaded={(saved, file) => {
          setSelected({
            url: saved.file_url,
            label: "Загружено · " + file.name,
          });
          onChange(saved.file_url);
        }}
        {...coverFileOptions}
      />
      {selected && (
        <div className="flex flex-wrap gap-2 items-center">
          <CoverPreview url={selected.url} />
          <p role="status" className="break-all text-sm">
            {selected.label}
          </p>
          {!initial && (
            <p className="text-sm text-dark-gray">
              Если закрыть форму без сохранения, файл останется в хранилище.
            </p>
          )}
          <Button
            disabled={busy}
            type="button"
            variant="secondary"
            onClick={() => {
              setSelected(null);
              onChange("");
              picker.current?.focus();
            }}
          >
            Убрать обложку
          </Button>
        </div>
      )}
    </>
  );
}

export function CoverPreview({ url }: { url: string }) {
  return (
    <div className="text-sm text-dark-gray [&_img]:h-20 [&_img]:w-32 [&_img]:rounded-lg [&_img]:object-contain bg-base-sunken rounded-lg">
      <FileImage src={url} alt="Обложка курса" />
    </div>
  );
}
