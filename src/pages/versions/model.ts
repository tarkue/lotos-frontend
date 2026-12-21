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
};
export type Module = { title: string; position: number; materials: Material[] };
export type Content = {
  title: string;
  description?: string | null;
  modules: Module[];
};
export type Draft = { course_id: number; revision: number; content: Content };
export type Version = {
  id: number;
  number: number;
  message: string;
  created_at: string;
  restored_from: number | null;
};
export const field =
  "mt-1 block w-full min-w-0 rounded-lg border border-base-border bg-base px-3 py-2 min-h-11 focus:outline-2 focus:outline-primary-hover";
export const panel =
  "min-w-0 rounded-2xl bg-base p-4 sm:p-5 space-y-4 [overflow-wrap:anywhere]";
export const action = "max-w-full !h-auto min-h-11 !whitespace-normal py-2";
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
