"use client";

import { type ComponentProps, type MouseEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { useModals } from "@/src/shared/ui/modal";

import { DownloadPdf } from "@/src/features/document-requests/file";
import {
  FetchError,
  Pages,
  statusLabel,
  useDocumentView,
  revealPageStart,
} from "./common";
import { Publish } from "./publish";

const actionClass =
  "min-h-11 max-w-full whitespace-normal wrap-anywhere text-balance";

type AdminClient = Pick<
  typeof api.documents,
  "groups" | "publish" | "published" | "recipients" | "response"
>;

function AdminPages(props: ComponentProps<typeof Pages>) {
  return (
    <div className="empty:hidden [&>div]:flex-wrap [&_button]:shrink-0 [&_button]:w-auto [&_button]:min-w-8">
      <Pages {...props} />
    </div>
  );
}

function Recipients({
  id,
  documents,
  page,
  onPage,
}: {
  id: number;
  documents: AdminClient;
  page: number;
  onPage: (page: number) => void;
}) {
  const list = useQuery({
    queryKey: ["document-recipients", id, page],
    queryFn: () => documents.recipients(id, page),
  });
  if (list.isError)
    return <FetchError error={list.error} retry={() => list.refetch()} />;
  if (list.isPending) return <p>Загрузка получателей…</p>;
  return (
    <section className="space-y-3">
      <h3 className="font-medium">Получатели ({list.data.total})</h3>
      {!list.data.total && <p>Получателей нет</p>}
      <ul className="divide-y divide-light-gray">
        {list.data.items.map((row, index) => (
          <li
            ref={page > 1 && index === 0 ? revealPageStart : undefined}
            key={row.student_id}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
          >
            <div className="min-w-0 wrap-anywhere">
              <p>
                {row.last_name} {row.first_name}
              </p>
              <p className="text-sm text-dark-gray">{row.group_name}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {row.submitted_at ? (
                <>
                  Получен {statusLabel(row.submitted_at)}
                  <DownloadPdf
                    load={() => documents.response(id, row.student_id)}
                    name={`response-${id}-${row.student_id}.pdf`}
                    iconOnly
                  >{`Скачать ответ: ${row.last_name} ${row.first_name}`}</DownloadPdf>
                </>
              ) : (
                "Ожидается"
              )}
            </div>
          </li>
        ))}
      </ul>
      <AdminPages page={page} total={list.data.total} onPage={onPage} />
    </section>
  );
}

export function AdminDocuments({
  documents = api.documents,
}: {
  documents?: AdminClient;
}) {
  const [{ page, open, recipientsPage }, setView] = useDocumentView(
    "documentRequests",
    {
      page: 1,
      open: null as number | null,
      recipientsPage: 1,
    },
  );
  function showRequests(page: number, open: number | null, recipientsPage = 1) {
    setView({ page, open, recipientsPage });
  }
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const { addModal, removeModal } = useModals();
  const list = useQuery({
    queryKey: ["published-documents", page],
    queryFn: () => documents.published(page),
  });
  const createRequest = (event: MouseEvent<HTMLButtonElement>) => {
    // showModal возвращает фокус элементу, активному до открытия.
    event.currentTarget.focus({ preventScroll: true });
    setMessage("");
    const modalId = addModal({
      title: "Новый запрос",
      maxWidth: "700px",
      className: "min-h-0 max-h-[calc(100dvh-2rem)] overflow-hidden",
      fields: (
        <div className="min-h-0 overflow-y-auto overscroll-contain px-1 py-1">
          <Publish
            documents={documents}
            onPublished={() => {
              removeModal(modalId);
              showRequests(1, null);
              setMessage("Запрос опубликован");
              void client.invalidateQueries({
                queryKey: ["published-documents"],
              });
            }}
          />
        </div>
      ),
    });
  };

  return (
    <div className="w-full min-w-0 space-y-5 wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Запросы документов</h1>
        <Button
          size="small"
          className={actionClass}
          type="button"
          aria-haspopup="dialog"
          onClick={createRequest}
        >
          Создать запрос
        </Button>
      </div>
      {message && <p role="status">{message}</p>}
      {list.isError ? (
        <FetchError error={list.error} retry={() => list.refetch()} />
      ) : list.isPending ? (
        <p>Загрузка запросов…</p>
      ) : (
        <>
          {!list.data.total && <p>Опубликованных запросов пока нет</p>}
          {list.data.items.map((item) => (
            <article
              key={item.id}
              className="space-y-3 rounded-2xl bg-white p-[12px] sm:p-6"
            >
              <h2 className="text-lg font-semibold wrap-anywhere">
                {item.title}
              </h2>
              <p className="whitespace-pre-wrap break-words">
                {item.description}
              </p>
              <Button
                size="small"
                className={actionClass}
                variant="muted"
                aria-expanded={open === item.id}
                onClick={() =>
                  showRequests(page, open === item.id ? null : item.id)
                }
              >
                {open === item.id
                  ? "Скрыть получателей"
                  : "Показать получателей"}
              </Button>
              {open === item.id && (
                <Recipients
                  documents={documents}
                  id={item.id}
                  page={recipientsPage}
                  onPage={(p) => showRequests(page, item.id, p)}
                />
              )}
            </article>
          ))}
          <AdminPages
            page={page}
            total={list.data.total}
            onPage={(p) => showRequests(p, null)}
          />
        </>
      )}
    </div>
  );
}
