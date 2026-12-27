import { z } from "zod";
import type {
  TestForStudentDTO,
  TestResultResponseDTO,
} from "@/src/shared/api/exports";

const conditions = z.object({
  total: z.number().int().positive(),
  texts: z.number().int().nonnegative(),
  threshold: z.number().min(0).max(100),
  answersAt: z.string().datetime({ offset: true }).nullable(),
});
export type ReviewConditions = z.infer<typeof conditions>;

export function reviewConditions(test: TestForStudentDTO): ReviewConditions {
  return {
    total: test.questions.length,
    texts: test.questions.filter((q) => q.type === "text").length,
    threshold: test.pass_threshold,
    answersAt:
      test.rules.correct_answers === "after_close"
        ? test.rules.closes_at
        : null,
  };
}

// The result endpoint omits the issued rules. Keep only those facts, never
// the answer key, question content, or anything the server can later hide.
export function createReviewHistory() {
  const memory = new Map<string, ReviewConditions>();
  function key(scope: string, id: number, startedAt: string) {
    return `review:${scope}${id}:${startedAt}`;
  }

  function remember(
    scope: string,
    id: number,
    startedAt: string,
    issued: ReviewConditions,
  ) {
    if (!startedAt) return;
    const name = key(scope, id, startedAt);
    if (memory.get(name) === issued) return;
    memory.set(name, issued);
    try {
      sessionStorage.setItem(name, JSON.stringify(issued));
    } catch {
      // The current page can still reopen a submitted attempt from memory.
    }
  }

  function forResult(
    scope: string,
    result: TestResultResponseDTO,
    issued?: ReviewConditions,
  ): ReviewConditions | undefined {
    const {
      attempt_id: id,
      started_at: startedAt,
      total_questions: total,
    } = result;
    if (issued) {
      if (issued.total !== total) return;
      // A successful GET can also confirm submission after a lost POST response.
      remember(scope, id, startedAt, issued);
      return issued;
    }
    if (!startedAt) return;
    const name = key(scope, id, startedAt);
    try {
      const saved = conditions.safeParse(
        memory.get(name) ?? JSON.parse(sessionStorage.getItem(name) ?? "null"),
      );
      if (
        saved.success &&
        saved.data.total === total &&
        saved.data.texts <= total
      )
        return saved.data;
    } catch {
      // With no reliable snapshot, avoid using the current preview's rules.
    }
  }

  return { remember, forResult };
}
