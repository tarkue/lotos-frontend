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
      className="min-h-11 tabular-nums shrink-0 text-primary-hover"
      aria-label={`Перейти к ${timestamp(start)}`}
      onClick={() => {
        const player = document
          .getElementById(playerId)
          ?.querySelector("video, audio");
        if (player instanceof HTMLMediaElement) {
          player.currentTime = start;
          const controller = player.closest("media-controller");
          controller
            ?.querySelector<HTMLElement>("media-play-button")
            ?.focus({ preventScroll: true });
          (controller ?? player).scrollIntoView({ block: "center" });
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
          <div key={i} className="flex flex-wrap items-baseline gap-2">
            <Time start={start} playerId={playerId} />
            <p className="min-w-0 flex-1 basis-32">{text}</p>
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
  onUnavailable,
  artifact,
  silent,
}: {
  id: number;
  artifact?: string;
  silent?: boolean;
  kind: Operation;
  onUnavailable: (error: unknown) => void;
  legacy?: string | null;
  playerId?: string;
}) {
  const result = useQuery({
    queryKey: ["media-result", id, kind, artifact],
    queryFn: ({ signal }) =>
      loadResult(id, kind, signal).catch((error) => {
        if (!signal.aborted) onUnavailable(error);
        throw error;
      }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const subtitles = useMutation({
    mutationFn: (format: "srt" | "vtt") => download(id, format),
    onError: onUnavailable,
  });
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-base-raised p-3">
      {kind === "transcription" && !silent && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm">Скачать субтитры</p>
          <div className="flex flex-wrap gap-2">
            {(["srt", "vtt"] as const).map((format) => (
              <Button
                key={format}
                aria-label={`Скачать субтитры ${format.toUpperCase()}`}
                variant="secondary"
                aria-disabled={subtitles.isPending}
                aria-busy={
                  subtitles.isPending && subtitles.variables === format
                }
                onClick={() => !subtitles.isPending && subtitles.mutate(format)}
              >
                {format.toUpperCase()}
              </Button>
            ))}
          </div>
          {subtitles.isError && (
            <p role="alert" className="w-full text-red text-sm">
              {getApiErrorMessage(subtitles.error)}
            </p>
          )}
        </div>
      )}
      {result.isPending ? (
        <p role="status">Загружаем текст…</p>
      ) : result.isError ? (
        <div>
          <p role="alert" className="w-full text-red text-sm">
            {getApiErrorMessage(result.error)}
          </p>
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
          className="max-h-[min(60dvh,30rem)] space-y-3 overflow-y-auto p-1 focus-visible:outline-2 focus-visible:outline-primary-hover"
        >
          {legacy &&
            typeof result.data !== "string" &&
            "segments" in result.data &&
            legacy.trim() !== result.data.text?.trim() && (
              <details>
                <summary className="cursor-pointer rounded-lg py-3 text-primary-hover focus-visible:outline-primary-hover">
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
