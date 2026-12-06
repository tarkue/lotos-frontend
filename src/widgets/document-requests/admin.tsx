"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { useModals } from "@/src/shared/ui/modal";
import { TableBuilder } from "@/src/shared/ui/table";
import { DownloadPdf } from "@/src/features/document-requests/file";
import { FetchError, Pages, statusLabel } from "./common";
import { Publish } from "./publish";

function Recipients({ id }: { id: number }) {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["document-recipients", id, page],
    queryFn: () => api.documents.recipients(id, page),
  });
  if (list.isError)
    return <FetchError error={list.error} retry={() => list.refetch()} />;
  if (list.isPending) return <p>Загрузка получателей…</p>;
  return (
    <section className="space-y-3 [&_th]:px-1 sm:[&_th]:px-4">
      <h3 className="font-medium">Получатели ({list.data.total})</h3>
      <TableBuilder
        data={list.data.items}
        emptyMessage="Получателей нет"
        columns={[
          {
            key: "last_name",
            header: "Получатель",
            cell: (_, row) => (
              <div className="px-2 whitespace-normal wrap-anywhere">
                {row.last_name} {row.first_name}
                <div className="text-sm text-dark-gray">{row.group_name}</div>
              </div>
            ),
          },
          {
            key: "submitted_at",
            header: "Ответ",
            cell: (_, row) => statusLabel(row.submitted_at),
          },
        ]}
        action={({ row }) =>
          row.submitted_at ? (
            <DownloadPdf
              load={() => api.documents.response(id, row.student_id)}
              name={`response-${id}-${row.student_id}.pdf`}
              iconOnly
            >
              Скачать ответ
            </DownloadPdf>
          ) : null
        }
      />
      <Pages page={page} total={list.data.total} onPage={setPage} />
    </section>
  );
}

export function AdminDocuments() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const { addModal, removeModal } = useModals();
  const list = useQuery({
    queryKey: ["published-documents", page],
    queryFn: () => api.documents.published(page),
  });
  const createRequest = () => {
    setMessage("");
    const modalId = addModal({
      title: "Новый запрос",
      maxWidth: "700px",
      className: "min-h-0 max-h-[calc(100dvh-2rem)] overflow-hidden",
      fields: (
        <div className="min-h-0 overflow-y-auto overscroll-contain px-1 py-1">
          <Publish
            onPublished={() => {
              removeModal(modalId);
              setPage(1);
              setOpen(null);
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
    <div className="w-full min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Запросы документов</h1>
        <Button type="button" aria-haspopup="dialog" onClick={createRequest}>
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
              className="space-y-3 rounded-2xl bg-white p-4 sm:p-6"
            >
              <h2 className="text-xl font-medium break-words">{item.title}</h2>
              <p className="whitespace-pre-wrap break-words">
                {item.description}
              </p>
              <Button
                variant="muted"
                aria-expanded={open === item.id}
                onClick={() => setOpen(open === item.id ? null : item.id)}
              >
                {open === item.id
                  ? "Скрыть получателей"
                  : "Показать получателей"}
              </Button>
              {open === item.id && <Recipients id={item.id} />}
            </article>
          ))}
          <Pages
            page={page}
            total={list.data.total}
            onPage={(p) => {
              setPage(p);
              setOpen(null);
            }}
          />
        </>
      )}
    </div>
  );
}
