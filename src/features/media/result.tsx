import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { download, loadResult, Operation, Result } from "./api";

function timestamp(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

function Time({ start, playerId }: { start: number; playerId?: string }) {
  if (!playerId)
    return (
      <span className="shrink-0 whitespace-nowrap tabular-nums text-dark-gray">
        {timestamp(start)}
      </span>
    );
  return (
    <Button
      type="button"
      size="small"
      variant="muted"
      className="min-h-11 tabular-nums shrink-0"
      aria-label={`Перейти к ${timestamp(start)}`}
      onClick={() => {
        const player = document
          .getElementById(playerId)
          ?.querySelector("video, audio");
        if (player instanceof HTMLMediaElement) {
          player.currentTime = start;
          player.scrollIntoView({ block: "center" });
        }
      }}
    >
      {timestamp(start)}
    </Button>
  );
}

export function ResultBody({
  data,
  playerId,
}: {
  data: Result;
  playerId?: string;
}) {
  const [count, setCount] = useState(50);
  if (typeof data === "string")
    return <p className="whitespace-pre-wrap">{data}</p>;
  if ("segments" in data)
    return (
      <>
        {data.segments.slice(0, count).map(({ start, text }, i) => (
          <div
            key={i}
            className="flex flex-col items-start gap-1 sm:flex-row sm:items-baseline sm:gap-2"
          >
            <Time start={start} playerId={playerId} />
            <p className="min-w-0">{text}</p>
          </div>
        ))}
        {!data.segments.length && (data.text || "Речь не обнаружена")}
        {count < data.segments.length && (
          <Button variant="secondary" onClick={() => setCount(count + 50)}>
            Показать ещё
          </Button>
        )}
      </>
    );
  return [data, ...data.chapters].map((part, i) => (
    <article key={i} className="space-y-2">
      {i > 0 && <Time start={data.chapters[i - 1].start} playerId={playerId} />}
      <h4 className="font-semibold">{part.title}</h4>
      <p>{part.summary}</p>
      <ul className="list-disc pl-5">
        {part.key_points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </article>
  ));
}

export function MediaResult({
  id,
  kind,
  legacy,
  playerId,
}: {
  id: number;
  kind: Operation;
  legacy?: string | null;
  playerId?: string;
}) {
  const result = useQuery({
    queryKey: ["media-result", id, kind],
    queryFn: ({ signal }) => loadResult(id, kind, signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const subtitles = useMutation({
    mutationFn: (format: "srt" | "vtt") => download(id, format),
  });
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-base-raised p-3">
      {kind === "transcription" && (
        <div>
          <p className="mb-2 text-sm">Скачать субтитры</p>
          <div className="flex flex-wrap gap-2">
            {(["srt", "vtt"] as const).map((format) => (
              <Button
                key={format}
                aria-label={`Скачать субтитры ${format.toUpperCase()}`}
                variant="secondary"
                disabled={subtitles.isPending}
                onClick={() => subtitles.mutate(format)}
              >
                {format.toUpperCase()}
              </Button>
            ))}
          </div>
          {subtitles.isError && (
            <p role="alert">{getApiErrorMessage(subtitles.error)}</p>
          )}
        </div>
      )}
      {result.isPending ? (
        <p role="status">Загружаем текст…</p>
      ) : result.isError ? (
        <div>
          <p role="alert">{getApiErrorMessage(result.error)}</p>
          {legacy && <p className="whitespace-pre-wrap">{legacy}</p>}
          <Button variant="secondary" onClick={() => result.refetch()}>
            Загрузить снова
          </Button>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Результат обработки"
          className="max-h-96 space-y-3 overflow-auto focus-visible:outline-primary-hover"
        >
          {legacy &&
            typeof result.data !== "string" &&
            "segments" in result.data &&
            legacy.trim() !== result.data.text?.trim() && (
              <details>
                <summary className="cursor-pointer">
                  Исходный текст урока
                </summary>
                <p className="whitespace-pre-wrap">{legacy}</p>
              </details>
            )}
          <ResultBody data={result.data} playerId={playerId} />
        </div>
      )}
    </div>
  );
}
