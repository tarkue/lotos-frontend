"use client";
import { Download } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Button, buttonVariants } from "@/src/shared/ui/button";
import { useFileUrl } from "@/src/shared/ui/private-file";
import { Typography } from "@/src/shared/ui/typography";

const Player = dynamic(() => import("@/src/shared/ui/player"), {
  ssr: false,
  loading: () => <p role="status">Загрузка плеера…</p>,
});

export function MaterialVideoViewer({
  fileId,
  filename,
  url: sample,
  transcript,
  captions,
  onTrackError,
  onReady,
}: {
  fileId?: number;
  filename?: string;
  url?: string;
  transcript?: string | null;
  captions?: { url: string; language: string };
  onTrackError?: () => void;
  onReady?: (ready: boolean) => void;
}) {
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState<string>();
  const source = useFileUrl(fileId, attempt);
  const url = fileId ? source : sample;
  return (
    <div className="space-y-3">
      {url === undefined ? (
        <p role="status">Загрузка видео…</p>
      ) : !url || failed === url ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-base-raised p-3">
          <p role="alert" className="text-red">
            {url ? "Не удалось воспроизвести видео." : "Видео недоступно."}
          </p>
          {fileId && (
            <Button
              variant="secondary"
              className="max-sm:w-full"
              aria-label="Повторить загрузку видео"
              onClick={() => retry((n) => n + 1)}
            >
              Повторить загрузку
            </Button>
          )}
        </div>
      ) : (
        <Player
          key={url}
          url={url}
          captions={captions}
          onTrackError={onTrackError}
          onReady={() => onReady?.(true)}
          onDecodeError={() => {
            onReady?.(false);
            setFailed(url);
          }}
        />
      )}
      {filename && (
        <div className="flex flex-wrap items-center gap-2 sm-2:gap-6">
          <Typography.Subtitle component="h2" className="min-w-0 sm-2:w-72">
            {filename}
          </Typography.Subtitle>
          {fileId && url && (
            <a
              href={url}
              download={filename}
              className={buttonVariants({
                variant: "muted",
                className: "max-sm:w-full hover:bg-base-sunken",
              })}
            >
              <Download aria-hidden size={18} />
              Скачать оригинал
            </a>
          )}
        </div>
      )}
      {transcript && (
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
          {transcript}
        </p>
      )}
    </div>
  );
}
