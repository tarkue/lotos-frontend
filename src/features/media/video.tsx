import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MaterialVideoViewer } from "@/src/entity/material";
import { Button } from "@/src/shared/ui/button";
import { getApiErrorMessage } from "@/src/shared/api";
import { type Job, readCaptions } from "./api";

export function LessonVideo({
  id,
  name,
  job,
  playerId,
  onReady,
  onUnavailable,
}: {
  id: number;
  name: string;
  job?: Job;
  playerId: string;
  onReady?: (ready: boolean) => void;
  onUnavailable?: (error: unknown) => void;
}) {
  useEffect(() => () => onReady?.(false), [onReady]);
  const enabled = job?.status === "done" && job.result?.segment_count !== 0;
  const query = useQuery({
    queryKey: ["media-captions", id, job?.result?.artifact_id ?? job?.task_id],
    queryFn: ({ signal }) =>
      readCaptions(id, signal).catch((error) => {
        if (!signal.aborted) onUnavailable?.(error);
        throw error;
      }),
    enabled,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  const [broken, setBroken] = useState<string>();
  const blob = enabled && query.isSuccess ? query.data : undefined;
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const timer = setTimeout(() => setSource({ blob, url }), 0);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    };
  }, [blob]);
  const url = blob && source?.blob === blob ? source.url : undefined;
  const error = query.isError || (url && broken === url);
  return (
    <div id={playerId} className="mb-2 border-b border-base-border pb-3">
      <MaterialVideoViewer
        fileId={id}
        filename={name}
        onReady={onReady}
        captions={
          url && !error
            ? { url, language: job?.result?.language || "und" }
            : undefined
        }
        onTrackError={() => setBroken(url)}
      />
      {enabled && error && (
        <div className="flex flex-wrap gap-2 items-center">
          <p role="alert" className="text-sm text-red">
            Не удалось загрузить субтитры.{" "}
            {query.error && getApiErrorMessage(query.error)}
          </p>
          <Button
            variant="secondary"
            aria-label="Повторить загрузку субтитров"
            loading={query.isFetching}
            onClick={() => query.refetch()}
          >
            Повторить
          </Button>
        </div>
      )}
    </div>
  );
}
