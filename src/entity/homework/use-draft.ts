"use client";
import { useQuery, skipToken, useQueryClient } from "@tanstack/react-query";
import { useReducer } from "react";
import type { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";

// Keep text on in-app navigation only. AuthProvider clears this cache on a session change.
export function useHomeworkDraft(homework: HomeworkStudentItemResponseDTO) {
  const cache = useQueryClient();
  const key = [
    "homework-draft",
    homework.course_id,
    homework.module_id,
    homework.material_id,
    homework.id,
    homework.submission?.submitted_at,
  ];
  const { data } = useQuery<string | null>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const [, render] = useReducer((n: number) => n + 1, 0);
  function setDraft(value?: string) {
    // A request started in another mount must not erase newer edits.
    if (value === undefined && cache.getQueryData(key) !== data) return;
    cache.setQueryData(key, value ?? null);
    render();
  }
  return [data ?? undefined, setDraft] as const;
}
