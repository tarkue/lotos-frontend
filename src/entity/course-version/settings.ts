"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { z } from "zod";
import { api, getApiErrorMessage } from "@/src/shared/api";

const snapshot = z.object({
  course_id: z.number().int().positive(),
  revision: z.number().int().positive(),
  content: z
    .object({
      title: z.string(),
      modules: z.array(z.unknown()),
      theme: z
        .object({
          logo_file_id: z.number().nullable().optional(),
          palette: z.record(z.string(), z.string()).optional(),
        })
        .passthrough()
        .nullish(),
    })
    .passthrough(),
});
type Draft = z.infer<typeof snapshot>;
type Content = Draft["content"];

export function requiresCourseDraft(error: unknown) {
  return (
    isAxiosError(error) &&
    error.response?.status === 409 &&
    error.response.data?.detail ===
      "Edit the course draft and request publication"
  );
}

export function useSettingsDraft(course: number, user: number) {
  const [draft, setDraft] = useState<Draft>();
  const cache = useQueryClient();
  const url = "/courses/" + course + "/draft";
  const local = () => cache.getQueryData(["versions-input", user, course]);
  const pending =
    "Сначала сохраните незавершённые изменения во вкладке «Черновик».";
  async function prepare() {
    setDraft(undefined);
    if (local()) return pending;
    try {
      const data = snapshot.parse(await api.request({ url }));
      if (data.course_id !== course) throw new Error();
      setDraft(data);
      return (
        "Этот курс меняется через черновик. Подтвердите замену изменённых полей в редакции №" +
        data.revision +
        ". Ученики увидят изменения после публикации администратором."
      );
    } catch (error) {
      return getApiErrorMessage(
        error,
        "Не удалось прочитать черновик курса. Изменения остались в форме.",
      );
    }
  }
  async function save(patch: (content: Content) => Record<string, unknown>) {
    if (!draft || local()) return pending;
    try {
      const saved = snapshot.parse(
        await api.request({
          url,
          method: "PUT",
          data: {
            expected_revision: draft.revision,
            content: { ...draft.content, ...patch(draft.content) },
          },
        }),
      );
      if (saved.course_id !== course || saved.revision <= draft.revision)
        throw new Error();
      void cache.invalidateQueries({
        queryKey: ["course-draft", user, course],
      });
      return null;
    } catch (error) {
      if (isAxiosError(error)) {
        if (error.response?.status === 409)
          return "Черновик изменился. Проверьте новую редакцию перед повторным сохранением.";
        if (error.response?.data?.detail?.feature === "theme_versions")
          return "Ваш тариф не поддерживает версии оформления курса.";
      }
      return getApiErrorMessage(
        error,
        "Не удалось сохранить черновик. Изменения остались в форме.",
      );
    } finally {
      setDraft(undefined);
    }
  }
  return { ready: !!draft, prepare, save, clear: () => setDraft(undefined) };
}
