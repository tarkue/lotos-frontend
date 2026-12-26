"use client";

import { useId, useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import type { Assignment } from "@/src/shared/api/documents";
import {
  PdfPicker,
  OfflineDocumentError,
  DownloadPdf,
  errorMessage,
  pdfError,
} from "@/src/features/document-requests/file";
import { cn } from "@/src/shared/libs/utils";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import {
  FetchError,
  Pages,
  statusLabel,
  useDocumentView,
  revealPageStart,
} from "./common";

type InboxClient = Pick<typeof api.documents, "mine" | "template" | "submit">;

function AssignmentCard({
  documents,
  item,
  refresh,
  pageStart,
}: {
  pageStart: boolean;
  documents: InboxClient;
  item: Assignment;
  refresh: () => Promise<unknown>;
}) {
  const contentId = useId();
  const sent = Boolean(item.submitted_at);
  const [replacing, setReplacing] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const focusOnChange = useRef(false);
  useEffect(() => {
    if (focusOnChange.current) {
      actions.current
        ?.querySelector<HTMLElement>('[role="button"],button')
        ?.focus();
      focusOnChange.current = false;
    }
  }, [replacing]);
  const [expanded, setExpanded] = useState(!sent);
  const [files, setFiles] = useState<File[]>([]);
  const [version, setVersion] = useState(0);
  const submit = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      if (!navigator.onLine) throw new OfflineDocumentError();
      return documents.submit(item.id, files[0]);
    },
    onSuccess: async () => {
      setReplacing(false);
      setFiles([]);
      setVersion((v) => v + 1);
      await refresh();
    },
  });
  return (
    <article className="min-w-0">
      <h3 ref={pageStart ? revealPageStart : undefined}>
        <Button
          type="button"
          variant="muted"
          size="none"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
          className="w-full min-h-11 rounded-lg whitespace-normal text-left"
        >
          <span className="flex w-full min-w-0 items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <span className="block text-lg wrap-anywhere">{item.title}</span>
              {!sent && (
                <span className="block text-sm text-dark-gray">
                  Ожидает ответа
                </span>
              )}
              {sent && (
                <span className="flex items-center gap-2 text-sm text-green">
                  <span aria-hidden="true">
                    <Icon glyph="done" size="16" color="green" />
                  </span>
                  Отправлено {statusLabel(item.submitted_at)}
                </span>
              )}
            </span>
            <span aria-hidden="true" className="shrink-0">
              <Icon
                glyph="arrow-down"
                className={cn(
                  "transition-transform duration-300 motion-reduce:transition-none",
                  expanded && "rotate-180",
                )}
                size="20"
                color="dark-gray"
              />
            </span>
          </span>
        </Button>
      </h3>
      <div
        id={contentId}
        inert={!expanded}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-4 pt-4 px-1 pb-1">
            <p className="whitespace-pre-wrap break-words">
              {item.description}
            </p>
            <DownloadPdf
              load={() => documents.template(item.id)}
              name={`template-${item.id}.pdf`}
            >
              Скачать шаблон
            </DownloadPdf>
            <div ref={actions}>
              {sent && !replacing ? (
                <Button
                  onClick={() => {
                    submit.reset();
                    focusOnChange.current = true;
                    setReplacing(true);
                  }}
                >
                  Заменить ответ
                </Button>
              ) : (
                <fieldset
                  disabled={submit.isPending}
                  className="space-y-3 min-w-0"
                >
                  <legend>Подписанный документ</legend>
                  {sent && <p>Новый PDF заменит предыдущий ответ.</p>}
                  <PdfPicker
                    disabled={submit.isPending}
                    key={version}
                    files={files}
                    onChange={setFiles}
                  />
                  <Button
                    disabled={
                      !files.length || !!pdfError(files) || submit.isPending
                    }
                    onClick={() => submit.mutate()}
                  >
                    {submit.isPending
                      ? "Загрузка…"
                      : sent
                        ? "Подтвердить замену"
                        : "Отправить ответ"}
                  </Button>
                  {sent && (
                    <Button
                      variant="muted"
                      onClick={() => {
                        focusOnChange.current = true;
                        setReplacing(false);
                        setFiles([]);
                        submit.reset();
                      }}
                    >
                      Отмена
                    </Button>
                  )}
                </fieldset>
              )}
            </div>
            {submit.isSuccess && <p role="status">Ответ отправлен</p>}
            {submit.isError && (
              <p role="alert" className="text-red">
                {errorMessage(submit.error)}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function AssignedDocuments({
  userId,
  documents = api.documents,
}: {
  userId: number;
  documents?: InboxClient;
}) {
  const [page, setPage] = useDocumentView("documentInbox-" + userId, 1);
  const list = useQuery({
    queryKey: ["assigned-documents", userId, page],
    queryFn: () => documents.mine(page),
    gcTime: 0,
  });
  return (
    <div className="w-full min-w-0 space-y-4">
      <h1 className="text-2xl font-semibold">Документы</h1>
      {list.isError ? (
        <FetchError error={list.error} retry={() => list.refetch()} />
      ) : list.isPending ? (
        <p>Загрузка документов…</p>
      ) : (
        <div className="space-y-6 rounded-2xl bg-base p-4 sm:p-6">
          {!list.data.total && <p>Вам пока не назначили запросы документов</p>}
          {list.data.total > 0 && (
            <h2 className="text-lg font-semibold">
              Входящие ({list.data.total})
            </h2>
          )}
          {list.data.items.map((item, index) => (
            <AssignmentCard
              pageStart={page > 1 && index === 0}
              documents={documents}
              key={item.id}
              item={item}
              refresh={list.refetch}
            />
          ))}
          <Pages page={page} total={list.data.total} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
