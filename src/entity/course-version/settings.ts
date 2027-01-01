"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { z } from "zod";
import { api, getApiErrorMessage } from "@/src/shared/api";

const draftTheme = z
  .object({
    schema_version: z.literal(1),
    logo_file_id: z.number().int().positive().nullable(),
    palette: z.object({
      primary: z.string(),
      background: z.string(),
      accent: z.string(),
    }),
  })
  .passthrough();

const snapshot = z.object({
  course_id: z.number().int().positive(),
  revision: z.number().int().positive(),
  content: z
    .object({
      title: z.string(),
      modules: z.array(z.unknown()),
      description: z.string().nullable(),
      img_url: z.string().nullable(),
      theme: draftTheme.nullable(),
    })
    .passthrough(),
});
type Draft = z.infer<typeof snapshot>;
type Content = Draft["content"];

function matchesPatch(content: Content, changes: Record<string, unknown>) {
  return Object.entries(changes).every(([key, expected]) => {
    if (key !== "theme") return content[key] === expected;
    // CoursePalette uppercases HEX strings on the server.
    const theme = draftTheme.safeParse(expected);
    const actual = content.theme;
    if (
      !theme.success ||
      !actual ||
      actual.logo_file_id !== theme.data.logo_file_id
    )
      return false;
    const palette = theme.data.palette;
    return (["primary", "background", "accent"] as const).every(
      (name) =>
        actual.palette[name].toUpperCase() === palette[name].toUpperCase(),
    );
  });
}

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
      const changes = patch(draft.content);
      const saved = snapshot.safeParse(
        await api.request({
          url,
          method: "PUT",
          data: {
            expected_revision: draft.revision,
            content: { ...draft.content, ...changes },
          },
        }),
      );
      if (
        !saved.success ||
        saved.data.course_id !== course ||
        saved.data.revision !== draft.revision + 1 ||
        !matchesPatch(saved.data.content, changes)
      )
        return "Не удалось подтвердить сохранение черновика. Проверьте его содержимое перед повторной записью.";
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
