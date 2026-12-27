"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Button } from "@/src/shared/ui/button";
import { useState } from "react";
import { api, getApiErrorMessage } from "@/src/shared/api";
import {
  isMediaLesson,
  MaterialFileHeading,
  type Material,
} from "@/src/entity/material";
import { LessonVideo } from "./video";
import {
  download,
  enqueue,
  getStatus,
  Job,
  Operation,
  operationFor,
  resultUnavailable,
} from "./api";
import { failure, readyAction } from "./status";
import { MediaRow } from "./row";
import { MediaResult } from "./result";

const labels = {
  transcription: ["Расшифровка", "Расшифровать"],
  document: ["Текст документа", "Извлечь текст"],
  presentation: ["Презентация в PDF", "Создать PDF"],
  summary: ["Конспект", "Создать конспект"],
  inspect: ["Целостность файла", "Проверить"],
};
const statuses = {
  not_requested: "Не запускалось",
  pending: "В очереди",
  processing: "В обработке",
  done: "Готово",
  failed: "Ошибка обработки",
};

interface Props {
  id: number;
  manage: boolean;
  playerId?: string;
  legacy?: string | null;
}
function useStatus(id: number, kind: Operation, manage: boolean) {
  const client = useQueryClient();
  const key = ["media", id, kind, manage];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      getStatus(
        id,
        kind,
        signal,
        client.getQueryData<Job>(key)?.task_id ?? undefined,
      ),
    retry: false,
    gcTime: kind === "inspect" ? 30 * 60 * 1000 : 0,
    refetchInterval: ({ state }) =>
      !state.error &&
      (state.data?.status === "pending" || state.data?.status === "processing")
        ? 3000
        : false,
  });
  const [invalid, setInvalid] = useState<string | null>();
  const denied =
    isAxiosError(query.error) &&
    [401, 403].includes(query.error.response?.status ?? 0);
  const transient =
    isAxiosError(query.error) &&
    (!query.error.response || query.error.response.status >= 500);
  const keepResult = query.data?.status === "done" && transient;
  const current = query.isSuccess || keepResult ? query.data : undefined;
  const artifact = current?.result?.artifact_id ?? current?.task_id ?? null;
  // A cache entry of the expected length can still fail its checksum on read.
  const job: Job | undefined =
    invalid === artifact && current?.status === "done"
      ? { status: "failed", error_code: "cache_missing" }
      : current;
  function refreshMissing(error: unknown) {
    if (!resultUnavailable(error)) return;
    if (
      manage &&
      (kind === "transcription" || kind === "summary") &&
      isAxiosError(error) &&
      error.response?.status === 409
    )
      setInvalid(artifact);
    void query.refetch();
  }
  return {
    query,
    key,
    client,
    job,
    keepResult,
    refreshMissing,
    setInvalid,
    denied,
  };
}

function Task({
  kind,
  videoName,
  ...props
}: Props & { kind: Operation; videoName?: string }) {
  const state = useStatus(props.id, kind, props.manage);
  const [ready, setReady] = useState(false);
  const video = videoName && props.playerId;
  return (
    <>
      {video && state.denied && (
        <p role="alert" className="text-red">
          Видео недоступно.
        </p>
      )}
      {video && !state.denied && (
        <LessonVideo
          id={props.id}
          name={videoName!}
          job={state.job}
          onUnavailable={state.refreshMissing}
          playerId={video}
          onReady={setReady}
        />
      )}
      <TaskDetails
        {...props}
        playerId={video && !ready ? undefined : props.playerId}
        kind={kind}
        state={state}
      />
    </>
  );
}

function TaskDetails({
  kind,
  id,
  manage,
  playerId,
  legacy,
  state,
}: Props & { kind: Operation; state: ReturnType<typeof useStatus> }) {
  const [open, setOpen] = useState(false);
  const { client, key, query, job, keepResult, refreshMissing } = state;
  const org = useQuery({
    queryKey: ["media-organization"],
    queryFn: () => api.getOrganization(),
    enabled: kind === "summary" && manage,
    retry: false,
  });
  const start = useMutation({
    mutationFn: async (job: Job) => {
      try {
        return await enqueue(id, kind, job);
      } catch (error) {
        // A lost POST response can still mean the worker accepted the job.
        const current = await query.refetch();
        if (
          current.isSuccess &&
          (["pending", "processing"].includes(current.data.status) ||
            (current.data.status === "done" &&
              job.error_code !== "cache_missing"))
        )
          return current.data;
        throw error;
      }
    },
    onSuccess: async (job) => {
      pdf.reset();
      setOpen(false);
      state.setInvalid(undefined);
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, job);
    },
  });
  const pdf = useMutation({
    mutationFn: () => download(id, "pdf"),
    onError: refreshMissing,
  });
  const [title, verb] = labels[kind];
  const done = job?.status === "done";
  const silent = job?.result?.segment_count === 0;
  const fallback = !query.isPending && !state.denied && legacy && !done && (
    <details className="py-3">
      <summary className="cursor-pointer rounded-lg py-3 text-primary-hover focus-visible:outline-primary-hover">
        Текст урока
      </summary>
      <p className="whitespace-pre-wrap">{legacy}</p>
    </details>
  );
  const lost =
    !manage && job?.status === "failed" && job.error_code === "cache_missing";
  if (!manage && !done && !query.error && !lost) return fallback || null;
  if (!job || lost)
    return (
      <>
        {fallback}
        <MediaRow
          title={title}
          status={
            lost
              ? "Результат недоступен"
              : query.error
                ? "Статус недоступен"
                : "Проверяем статус…"
          }
          error={query.error ? getApiErrorMessage(query.error) : undefined}
          action={query.error || lost ? "Обновить" : undefined}
          onAction={() => {
            setOpen(false);
            void query.refetch();
          }}
          busy={query.isFetching}
        />
      </>
    );
  const locked = kind === "summary" && !org.data?.features.lecture_summaries;
  const canStart =
    manage && (job.status === "not_requested" || job.status === "failed");
  const error =
    (canStart && start.error) ||
    (done && pdf.error) ||
    (canStart && locked && org.error);
  const status =
    canStart && locked
      ? org.isPending
        ? "Проверяем доступ…"
        : org.error
          ? "Не удалось проверить тариф"
          : "Недоступно на вашем тарифе"
      : statuses[job.status];
  let action: string | undefined;
  if (done) action = readyAction(kind, open);
  else if (canStart && !locked)
    action = job.status === "failed" ? "Повторить" : verb;
  else if (canStart && org.error) action = "Обновить";
  return (
    <>
      {fallback}
      <MediaRow
        title={title}
        status={status}
        error={
          error ? getApiErrorMessage(error) : locked ? undefined : failure(job)
        }
        action={action}
        expanded={
          done && kind !== "inspect" && kind !== "presentation"
            ? open
            : undefined
        }
        busy={start.isPending || pdf.isPending || (locked && org.isFetching)}
        secondary={kind === "inspect"}
        ready={done}
        onAction={() => {
          if (!done) {
            if (locked) void org.refetch();
            else start.mutate(job);
          } else if (kind === "presentation") pdf.mutate();
          else setOpen(!open);
        }}
      >
        {keepResult && (
          <div className="mt-2">
            <p role="alert">{getApiErrorMessage(query.error)}</p>
            <Button variant="secondary" onClick={() => query.refetch()}>
              Обновить статус
            </Button>
          </div>
        )}
        {done && open && (
          <MediaResult
            onUnavailable={refreshMissing}
            artifact={job.result?.artifact_id}
            silent={silent}
            id={id}
            kind={kind}
            playerId={playerId}
            legacy={legacy}
          />
        )}
      </MediaRow>
      {kind === "transcription" && done && !silent && (
        <Task kind="summary" id={id} manage={manage} playerId={playerId} />
      )}
    </>
  );
}

export function LessonMedia({
  material,
  manage,
}: {
  material: Pick<
    Material,
    "type" | "files" | "transcript" | "tests" | "has_tests"
  >;
  manage: boolean;
}) {
  const files = material.files ?? [];
  const attachment = isMediaLesson(material);
  if (!files.length)
    return attachment ? (
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {material.transcript || "В уроке пока нет файлов."}
      </p>
    ) : null;
  return (
    <div className="min-w-0 divide-y divide-base-border [overflow-wrap:anywhere]">
      {files.map(({ file_id: id, file }, index) => {
        const name = file.original_filename;
        const kind = operationFor(name);
        const video = index === 0 && material.type === "video";
        const playerId = video ? `lesson-player-${id}` : undefined;
        const legacy = video ? material.transcript : null;
        const showTask = kind && (manage || kind !== "document");
        if (!attachment && !manage && !showTask) return null;
        return (
          <section
            key={id}
            aria-label={`Обработка файла ${name}`}
            className="min-w-0 py-4 first:pt-0 last:pb-0"
          >
            {!video && <MaterialFileHeading id={id} name={name} />}
            {video && !showTask && (
              <LessonVideo id={id} name={name} playerId={playerId!} />
            )}
            {showTask && (
              <Task
                kind={kind}
                id={id}
                manage={manage}
                playerId={playerId}
                videoName={video ? name : undefined}
                legacy={legacy}
              />
            )}
            {!showTask && legacy && (
              <p className="whitespace-pre-wrap">{legacy}</p>
            )}
            {manage && <Task kind="inspect" id={id} manage />}
          </section>
        );
      })}
    </div>
  );
}

export { MediaRow } from "./row";
