import type { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";

export function canAnswerHomework(homework: HomeworkStudentItemResponseDTO) {
  return (
    !homework.submission ||
    (homework.can_resubmit && homework.status === "reviewed")
  );
}
