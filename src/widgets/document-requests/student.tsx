"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import type { Assignment } from "@/src/shared/api/controllers/document-requests.controller";
import {
  PdfPicker,
  DownloadPdf,
  errorMessage,
  pdfError,
} from "@/src/features/document-requests/file";
import { Button } from "@/src/shared/ui/button";
import { FetchError, Pages } from "./common";

function AssignmentCard({
  item,
  refresh,
}: {
  item: Assignment;
  refresh: () => Promise<unknown>;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [version, setVersion] = useState(0);
  const submit = useMutation({
    mutationFn: () => api.documents.submit(item.id, files[0]),
    onSuccess: async () => {
      setFiles([]);
      setVersion((v) => v + 1);
      await refresh();
    },
  });
  return (
    <article className="space-y-4 rounded-2xl bg-white p-4 sm:p-6">
      <header>
        <h2 className="text-xl font-medium break-words">{item.title}</h2>
        <p className="text-sm text-dark-gray">
          {item.submitted_at ? "Ответ получен" : "Ожидается ваш ответ"}
        </p>
      </header>
      <p className="whitespace-pre-wrap break-words">{item.description}</p>
      <DownloadPdf
        load={() => api.documents.template(item.id)}
        name={`template-${item.id}.pdf`}
      >
        Скачать шаблон
      </DownloadPdf>
      <fieldset disabled={submit.isPending} className="space-y-3 min-w-0">
        <legend>Подписанный документ</legend>
        <PdfPicker key={version} files={files} onChange={setFiles} />
        <Button
          disabled={!files.length || !!pdfError(files) || submit.isPending}
          onClick={() => submit.mutate()}
        >
          {submit.isPending
            ? "Загрузка…"
            : item.submitted_at
              ? "Заменить ответ"
              : "Отправить ответ"}
        </Button>
      </fieldset>
      {submit.isError && (
        <p role="alert" className="text-red">
          {errorMessage(submit.error)}
        </p>
      )}
    </article>
  );
}

export function StudentDocuments({ studentId }: { studentId: number }) {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["assigned-documents", studentId, page],
    queryFn: () => api.documents.mine(page),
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
        <>
          {!list.data.total && <p>Вам пока не назначили запросы документов</p>}
          {list.data.items.map((item) => (
            <AssignmentCard key={item.id} item={item} refresh={list.refetch} />
          ))}
          <Pages page={page} total={list.data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
