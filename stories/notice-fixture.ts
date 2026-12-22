import type { Notice } from "@/src/entity/notice";
export const deadline = {
  id: 2,
  kind: "test_deadline",
  course_id: 1,
  entity_id: 3,
  course_title:
    "Математический анализ. Дифференциальное исчисление функций одной переменной",
  message: "До закрытия теста осталось не более суток",
  created_at: "2026-12-22T12:00:00Z",
  due_at: "2026-12-23T08:00:00Z",
  read_at: null,
} satisfies Notice;
