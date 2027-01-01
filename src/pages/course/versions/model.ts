import { z } from "zod";
import type { contentSchema, draftSchema } from "@/src/entity/course-version";
export type { Version } from "@/src/entity/course-version";
export const titleSchema = z.string().trim().min(1).max(255);
export const messageSchema = z.string().max(500);
export type Content = z.infer<typeof contentSchema>;
export type Module = Content["modules"][number];
export type Material = Module["materials"][number];
export type Draft = z.infer<ReturnType<typeof draftSchema>>;
export type EditTarget = { unit?: number; item?: number };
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

export function publishedPath(content: Content, path: string[]) {
  if (!path.some((part) => part.startsWith("p"))) return;
  const matches = (
    part: string,
    item: { id?: number | null; position: number },
  ) =>
    part.startsWith("p")
      ? item.position === Number(part.slice(1))
      : item.id === Number(part);
  const unit = content.modules.find((m) => matches(path[0], m));
  if (!unit?.id) return;
  if (!path[1]) return [String(unit.id)];
  const lesson = unit.materials.find((m) => matches(path[1], m));
  if (lesson?.id) return [String(unit.id), String(lesson.id)];
}
