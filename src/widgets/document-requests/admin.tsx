"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/shared/ui/table";
import { DownloadPdf } from "@/src/features/document-requests/file";
import { FetchError, Pages, statusLabel } from "./common";
import { DocumentGroups } from "./groups";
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
    <section className="space-y-3">
      <h3 className="font-medium">Получатели ({list.data.total})</h3>
      {list.data.total ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ученик</TableHead>
              <TableHead>Ответ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.data.items.map((row) => (
              <TableRow key={row.student_id}>
                <TableCell className="p-2 whitespace-normal break-words">
                  {row.last_name} {row.first_name}
                  <div className="text-sm">{row.group_name}</div>
                </TableCell>
                <TableCell className="p-2">
                  {statusLabel(row.submitted_at)}
                  {row.submitted_at && (
                    <DownloadPdf
                      load={() => api.documents.response(id, row.student_id)}
                      name={`response-${id}-${row.student_id}.pdf`}
                    >
                      Скачать ответ
                    </DownloadPdf>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p>Получателей нет</p>
      )}
      <Pages page={page} total={list.data.total} onPage={setPage} />
    </section>
  );
}

export function AdminDocuments() {
  const [page, setPage] = useState(1);
  const [manageGroups, setManageGroups] = useState(false);
  const [create, setCreate] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["published-documents", page],
    queryFn: () => api.documents.published(page),
  });
  return (
    <div className="w-full min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Запросы документов</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            aria-expanded={manageGroups}
            onClick={() => setManageGroups(!manageGroups)}
          >
            Группы учеников
          </Button>
          <Button
            onClick={() => {
              setCreate(!create);
              setMessage("");
            }}
          >
            {create ? "Закрыть форму" : "Создать запрос"}
          </Button>
        </div>
      </div>
      {manageGroups && <DocumentGroups />}
      {create && (
        <Publish
          onPublished={() => {
            setCreate(false);
            setPage(1);
            setOpen(null);
            setMessage("Запрос опубликован");
            void client.invalidateQueries({
              queryKey: ["published-documents"],
            });
          }}
        />
      )}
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
                variant="secondary"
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
