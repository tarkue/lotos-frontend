"use client";
import { useFileUrl } from "@/src/shared/ui/private-file";
import { Icon } from "@/src/shared/ui/icon";
import { Typography } from "@/src/shared/ui/typography";
import dynamic from "next/dynamic";
import { Button } from "@/src/shared/ui/button";
import { Suspense, useState } from "react";

const Player = dynamic(() => import("@/src/shared/ui/player"));

export const MaterialVideoViewer = ({
  fileId,
  filename,
  url: sample,
  transcript,
}: {
  fileId?: number;
  filename?: string;
  url?: string;
  transcript?: string | null;
}) => {
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState<string>();
  const source = useFileUrl(fileId, attempt);
  const url = fileId ? source : sample;
  return (
    <div className="flex flex-col w-full gap-6">
      <div className="gap-4 rounded-xl overflow-hidden w-full flex flex-col">
        <Suspense>
          {url ? (
            failed === url ? (
              <div role="alert">Не удалось воспроизвести видео.</div>
            ) : (
              <Player url={url} onDecodeError={() => setFailed(url)} />
            )
          ) : (
            <p role="status">
              {url === undefined ? "Загрузка видео…" : "Видео недоступно"}
              {url === "" && (
                <Button onClick={() => retry((n) => n + 1)}>Повторить</Button>
              )}
            </p>
          )}
        </Suspense>
        {fileId && url && (
          <a
            className="self-start underline"
            href={url}
            download={filename || "video"}
          >
            Скачать оригинал
          </a>
        )}
      </div>
      {transcript && (
        <div className="flex flex-col w-full gap-2 p-4 rounded-xl bg-base-raised border border-base-border">
          <div className="flex gap-3 w-full">
            <Icon glyph="ai" size="20" color="black" />
            <Typography.Body bold className="text-black">
              Краткое содержание
            </Typography.Body>
          </div>
          <Typography.Body className="w-full text-wrap text-black">
            {transcript}
          </Typography.Body>
        </div>
      )}
    </div>
  );
};
