import { z } from "zod";
export type { Version } from "@/src/entity/course-version";
export const titleSchema = z.string().trim().min(1).max(255);
export const messageSchema = z.string().max(500);
export type Test = {
  title: string;
  status: "draft" | "published";
  questions: {
    text: string;
    options: { content: string; is_correct: boolean }[];
  }[];
};
export type Material = {
  title: string;
  position: number;
  type: string;
  text_content?: string | null;
  content_url?: string | null;
  file_ids?: number[];
  transcript?: string | null;
  tests?: Test[];
  homework?: { description: string; deadline: string }[];
};
export type Module = { title: string; position: number; materials: Material[] };
export type Content = {
  title: string;
  description?: string | null;
  img_url?: string | null;
  theme?: unknown;
  modules: Module[];
};
export type Draft = { course_id: number; revision: number; content: Content };
export const panel =
  "min-w-0 scroll-mt-[calc(var(--header-height)+0.75rem)] rounded-xl bg-base p-3 sm:p-4 space-y-3 [overflow-wrap:anywhere]";
export const action =
  "max-w-full !h-auto min-h-10 !whitespace-normal !px-3 py-1.5";
export const jumpLink =
  "inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-primary-hover hover:underline focus-visible:outline-2";
export function nextPosition(items: { position: number }[]) {
  return Math.max(0, ...items.map((item) => item.position)) + 1;
}

export function publicationIssue(content?: Content) {
  const materials =
    content?.modules.flatMap((module) => module.materials) ?? [];
  if (!materials.length) return "Для публикации добавьте материал.";
  if (
    materials.some(
      (a) =>
        !(
          a.text_content?.trim() ||
          a.transcript ||
          a.content_url ||
          a.file_ids?.length
        ),
    )
  )
    return "Добавьте содержимое в каждый материал.";
  if (materials.some((a) => a.tests?.some((test) => test.status === "draft")))
    return "Перед публикацией откройте и проверьте каждый черновик теста.";
}
