"use client";
import { useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { submissionStatus } from "@/src/entity/homework";
import {
  ReviewSubmission,
  type CheckSubmission,
} from "@/src/features/submission-actio";
import { api, getApiErrorMessage } from "@/src/shared/api";
import type {
  HomeworkResponseDTO,
  HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { tokenStorage } from "@/src/shared/api/utils/cookie-store";
import { Input } from "@/src/shared/ui/input";
import Pagination from "@/src/shared/ui/pagination";
import { Typography } from "@/src/shared/ui/typography";

export type SubmissionPage = Awaited<
  ReturnType<typeof api.teacher.getHomeworkSubmissions>
>;

export function SubmissionList({
  homework,
  submissions,
  onReviewed,
  checkVersion,
  refreshing,
}: {
  homework: HomeworkResponseDTO;
  submissions: HomeworkSubmissionResponseDTO[];
  onReviewed: () => void;
  checkVersion: CheckSubmission;
  refreshing?: boolean;
}) {
  return (
    <ul className="divide-y divide-base-border">
      {submissions.map((submission) => {
        const status = submissionStatus(submission);
        return (
          <li
            key={submission.id}
            className="grid items-center gap-2 py-3 @2xl:grid-cols-[minmax(0,1fr)_9rem_9rem]"
          >
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-semibold">
                {submission.full_name || "Ученик"}
              </p>
              {submission.group_name && (
                <p className="text-sm text-dark-gray">
                  Группа {submission.group_name}
                </p>
              )}
            </div>
            <span className={"text-sm font-semibold " + status.color}>
              {status.label}
            </span>
            <ReviewSubmission
              homework={homework}
              submission={submission}
              checkVersion={checkVersion}
              refreshing={refreshing}
              onReviewed={onReviewed}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function HomeworkTable({
  homework,
  number,
  initialSubmissions,
}: {
  homework: HomeworkResponseDTO;
  number?: number;
  initialSubmissions?: SubmissionPage;
}) {
  const [open, setOpen] = useState(!number);
  const [{ page, lastTotal }, setPagination] = useState({
    page: 1,
    lastTotal: 0,
  });
  const cache = useQueryClient();
  const { course_id, module_id, material_id, id } = homework;
  const prefix = [
    "homework-submissions",
    course_id,
    module_id,
    material_id,
    id,
  ];
  // The filter belongs to this login and assignment, never to the URL or persistent storage.
  const filterKey = [
    "homework-filter",
    tokenStorage.getSessionId(),
    course_id,
    module_id,
    material_id,
    id,
  ];
  const { data: search = "" } = useQuery<string>({
    queryKey: filterKey,
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const queryKey = [...prefix, search.trim(), page];
  const getPage = (pageNumber: number) =>
    api.teacher.getHomeworkSubmissions(course_id, module_id, material_id, id, {
      page: pageNumber,
      search: search.trim() || undefined,
    });
  const firstPage =
    page === 1 && !search.trim() ? initialSubmissions : undefined;
  const query = useQuery({
    enabled: open,
    queryKey,
    queryFn: () => getPage(page),
    initialData: firstPage,
    staleTime: firstPage ? 5000 : 0,
    retry: false,
  });

  const checkVersion: CheckSubmission = async (item) => {
    // A failed preflight must not unmount the button that opened the dialog.
    const latest = await getPage(page);
    const match = (data: SubmissionPage) =>
      data.submissions.find((row) => row.id === item.id);
    let row = match(latest);
    // New submissions push the last row onto the next page.
    if (!row && page < latest.total_pages) row = match(await getPage(page + 1));
    if (row && row.updated_at === item.updated_at) return "current";
    cache.setQueryData(queryKey, latest);
    return row ? "changed" : "missing";
  };
  const total = query.data?.total_pages ?? lastTotal;
  return (
    <section
      aria-label={
        number ? "Сданные работы по заданию " + number : "Сданные работы"
      }
      className="min-w-0 space-y-3 border-t border-base-border pt-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {number ? (
          <Button
            variant="secondary"
            aria-expanded={open}
            aria-label={
              (open
                ? "Скрыть работы по заданию "
                : "Сданные работы по заданию ") + number
            }
            onClick={() => setOpen(!open)}
          >
            {open ? "Скрыть работы" : "Сданные работы"}
          </Button>
        ) : (
          <Typography.Subtitle>Сданные работы</Typography.Subtitle>
        )}
        {open && (
          <Input
            type="search"
            leftIcon={
              <Search className="size-5 shrink-0 text-dark-gray" aria-hidden />
            }
            className="w-full @lg:max-w-80"
            aria-label={
              number
                ? "Поиск по ученику в задании " + number
                : "Поиск по ученику"
            }
            placeholder="Имя или почта"
            value={search}
            onChange={(event) => {
              cache.setQueryData(filterKey, event.target.value);
              setPagination({ page: 1, lastTotal: 0 });
            }}
          />
        )}
      </div>
      {open &&
        (query.isPending ? (
          <p role="status">Загружаем работы…</p>
        ) : query.isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-red">
              {getApiErrorMessage(query.error)}
            </p>
            <Button variant="secondary" onClick={() => query.refetch()}>
              Повторить
            </Button>
          </div>
        ) : (
          <>
            {query.data.submissions.length ? (
              <SubmissionList
                homework={homework}
                submissions={query.data.submissions}
                refreshing={query.isFetching}
                checkVersion={checkVersion}
                onReviewed={() => cache.invalidateQueries({ queryKey: prefix })}
              />
            ) : (
              <p role="status" className="text-dark-gray">
                {search.trim()
                  ? "Ученики не найдены."
                  : "Пока никто не сдал работу."}
              </p>
            )}
          </>
        ))}
      {open && (
        <Pagination
          total={total}
          selected={page}
          onSelect={(next) => setPagination({ page: next, lastTotal: total })}
        />
      )}
    </section>
  );
}
