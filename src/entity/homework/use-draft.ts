"use client";
import { useQuery, skipToken, useQueryClient } from "@tanstack/react-query";
import { useReducer } from "react";
import type { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";
import { tokenStorage } from "@/src/shared/api/utils/cookie-store";

type Draft = { text?: string; files?: File[] };

// The login id survives token rotation. AuthProvider clears the cache on logout and account changes.
export function useHomeworkDraft(homework: HomeworkStudentItemResponseDTO) {
  const cache = useQueryClient();
  const key = [
    "homework-draft",
    tokenStorage.getSessionId(),
    homework.submission?.student_id,
    homework.course_id,
    homework.module_id,
    homework.material_id,
    homework.id,
    homework.submission?.submitted_at,
    homework.allowed_formats,
  ];
  const { data } = useQuery<Draft | null>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const [, render] = useReducer((n: number) => n + 1, 0);
  function update(value?: Draft) {
    // A request started in another mount must not erase newer edits.
    if (value === undefined && cache.getQueryData(key) !== data) return;
    cache.setQueryData(key, value ?? null);
    render();
  }
  return {
    text: data?.text,
    files: data?.files ?? [],
    setText: (text: string) => update({ ...data, text }),
    setFiles: (files: File[]) => update({ ...data, files }),
    clearDraft: () => update(),
  };
}
