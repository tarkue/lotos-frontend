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
  const fallback = new Map<string, ReviewConditions>();
  return (
    scope: string,
    result: TestResultResponseDTO,
    issued?: ReviewConditions,
  ): ReviewConditions | undefined => {
    const key = `review:${scope}${result.attempt_id}:${result.started_at}`;
    if (issued) {
      if (issued.total !== result.total_questions) return;
      try {
        sessionStorage.setItem(key, JSON.stringify(issued));
        fallback.delete(key);
      } catch {
        fallback.set(key, issued);
      }
      return issued;
    }
    try {
      const saved = conditions.safeParse(
        fallback.get(key) ?? JSON.parse(sessionStorage.getItem(key) ?? "null"),
      );
      if (
        saved.success &&
        saved.data.total === result.total_questions &&
        saved.data.texts <= saved.data.total
      )
        return saved.data;
    } catch {
      // With no reliable snapshot, avoid using the current preview's rules.
    }
  };
}
