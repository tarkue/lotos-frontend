import type { Route } from "@playwright/test";

// Browser-side readback after a PUT. The SSR fixture keeps its own course.
export function settingsResponse(title: string) {
  return (route: Route) =>
    route.fulfill({
      json: {
        id: 919,
        title,
        description: "Работа с формой и цветом",
        img_url: null,
        created_at: "2026-01-01T00:00:00Z",
        modules: [],
      },
    });
}
export const settingsSnapshot = {
  schema_version: 1,
  title: "Другой заголовок",
  description: null,
  img_url: null,
  theme: null,
  modules: [
    {
      id: 11,
      title: "Модуль",
      position: 1,
      materials: [
        {
          id: 12,
          title: "Урок",
          position: 1,
          type: "text",
          content_url: null,
          text_content: "Текст",
          transcript: null,
          file_ids: [14],
          homework: [
            {
              id: null,
              description: "Программа",
              deadline: "2028-06-01T00:00:00Z",
              allowed_formats: ["code"],
              code_config: {
                runtime: {
                  language: "python",
                  version: "3.12",
                  profile: "default",
                },
                starter: "",
                public: [{ stdin: "1", stdout: "2" }],
                hidden: [{ stdin: "3", stdout: "6" }],
              },
            },
          ],
          tests: [
            {
              id: 13,
              title: "Проверка",
              num_questions: 1,
              time_limit_seconds: null,
              pass_threshold: 70,
              generated_by_nn: false,
              status: "draft",
              rules: {
                sample_size: null,
                max_attempts: null,
                shuffle_questions: false,
                shuffle_options: false,
                opens_at: null,
                closes_at: null,
                correct_answers: "feedback_only",
                mistakes: "immediate",
                hints: "immediate",
              },
              questions: [
                {
                  id: null,
                  text: "2 + 2",
                  position: 1,
                  type: "single",
                  hint_text: null,
                  options: [
                    { id: null, content: "4", is_correct: true },
                    { id: null, content: "5", is_correct: false },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
