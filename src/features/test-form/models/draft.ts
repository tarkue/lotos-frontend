import { z } from "zod";
import type {
  SubmitTestRequestDTO,
  TestForStudentDTO,
  TestQuestionForStudentDTO,
} from "@/src/shared/api/exports";

const schema = z.record(
  z.string(),
  z.object({
    text: z.string().optional(),
    selected: z.array(z.number()).optional(),
    hint: z.boolean().optional(),
  }),
);
export type Draft = z.infer<typeof schema>;

// Keep in-page navigation working even if the browser denies session storage.
const fallback = new Map<string, Draft>();
export function saveDraft(key: string, draft: Draft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
    fallback.delete(key);
    return true;
  } catch {
    fallback.set(key, draft);
    return false;
  }
}
export function clearDraft(key: string) {
  fallback.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage is unavailable. */
  }
}
export function isTemporary(key?: string) {
  return !!key && fallback.has(key);
}
export function readDraft(key?: string): Draft {
  if (!key) return {};
  const local = fallback.get(key);
  if (local) return local;
  try {
    const value = schema.safeParse(
      JSON.parse(sessionStorage.getItem(key) ?? "{}"),
    );
    return value.success ? value.data : {};
  } catch {
    return {};
  }
}

export function selectedIds(question: TestQuestionForStudentDTO, draft: Draft) {
  const choices = question.options
    .filter((o) => draft[question.id]?.selected?.includes(o.id))
    .map((o) => o.id);
  return question.type === "single" ? choices.slice(0, 1) : choices;
}

export function prepareAnswers(
  test: TestForStudentDTO,
  draft: Draft,
): SubmitTestRequestDTO["answers"] {
  return test.questions.map((q): SubmitTestRequestDTO["answers"][number] => ({
    question_id: q.id,
    hint_used:
      test.rules.hints === "immediate" && !!q.hint_text && !!draft[q.id]?.hint,
    answer:
      q.type === "text"
        ? { text: draft[q.id]?.text?.trim() ?? "" }
        : { selected_option_ids: selectedIds(q, draft) },
  }));
}
