type Visibility = "never" | "after_finish" | "after_close";
export interface AttemptRules {
  sample_size: number | null;
  max_attempts: number | null;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  opens_at: string | null;
  closes_at: string | null;
  correct_answers: Visibility | "feedback_only";
  mistakes: Visibility | "immediate";
  hints: Visibility | "immediate";
}
