"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Button } from "@/src/shared/ui/button";
import { useState } from "react";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { Typography } from "@/src/shared/ui/typography";
import {
  download,
  enqueue,
  getStatus,
  Job,
  Operation,
  operationFor,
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
function Task({
  kind,
  id,
  manage,
  playerId,
  legacy,
}: Props & { kind: Operation }) {
  const [open, setOpen] = useState(false);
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
          ["pending", "processing", "done"].includes(current.data.status)
        )
          return current.data;
        throw error;
      }
    },
    onSuccess: async (job) => {
      pdf.reset();
      await client.cancelQueries({ queryKey: key });
      client.setQueryData(key, job);
    },
  });
  const pdf = useMutation({
    mutationFn: () => download(id, "pdf"),
    onError(error) {
      if (isAxiosError(error) && error.response?.status === 404)
        void query.refetch();
    },
  });
  const [title, verb] = labels[kind];
  const job = query.data;
  const done = job?.status === "done";
  const transient =
    isAxiosError(query.error) &&
    (!query.error.response || query.error.response.status >= 500);
  const keepResult = done && transient;
  const fallback = legacy && (!done || (query.error && !keepResult)) && (
    <details className="py-3">
      <summary className="cursor-pointer">Текст урока</summary>
      {legacy}
    </details>
  );
  if (!manage && !done && !query.error) return fallback || null;
  if ((query.error && !keepResult) || !job)
    return (
      <>
        {fallback}
        <MediaRow
          title={title}
          status={query.error ? "Статус недоступен" : "Проверяем статус…"}
          error={query.error ? getApiErrorMessage(query.error) : undefined}
          action={query.error ? "Обновить" : undefined}
          onAction={() => query.refetch()}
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
        error={error ? getApiErrorMessage(error) : failure(job)}
        action={action}
        expanded={
          done && kind !== "inspect" && kind !== "presentation"
            ? open
            : undefined
        }
        busy={start.isPending || pdf.isPending}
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
            id={id}
            kind={kind}
            playerId={playerId}
            legacy={legacy}
          />
        )}
      </MediaRow>
      {kind === "transcription" && done && (
        <Task kind="summary" id={id} manage={manage} playerId={playerId} />
      )}
    </>
  );
}

export function MediaTools({ name, ...props }: Props & { name: string }) {
  const kind = operationFor(name);
  if (!props.manage && (!kind || kind === "document"))
    return props.legacy ? (
      <p className="[overflow-wrap:anywhere]">{props.legacy}</p>
    ) : null;
  return (
    <section
      aria-label={`Обработка файла ${name}`}
      className="mt-5 min-w-0 rounded-xl border border-base-border p-4 [overflow-wrap:anywhere] [&:not(:has(section,details))]:hidden"
    >
      <Typography.Subtitle component="h3" className="mb-3">
        {name}
      </Typography.Subtitle>
      {!kind && props.legacy && <p>{props.legacy}</p>}
      {kind && <Task {...props} kind={kind} />}
      {props.manage && <Task id={props.id} manage kind="inspect" />}
    </section>
  );
}
