"use client";

import { HomeworkAction } from "@/src/features/homework-action";
import { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";
import { CodeSolution } from "@/src/features/code-homework/solution";

export function HomeworkActionsBlock({
  homework,
  courseId,
  moduleId,
  materialId,
}: {
  homework: HomeworkStudentItemResponseDTO;
  courseId: number;
  moduleId: number;
  materialId: number;
}) {
  if (homework.code_config)
    return <CodeSolution key={homework.id} homework={homework} />;
  const hasSubmission = !!homework.submission;
  const isReviewed = homework.status === "reviewed";
  const canResubmit = homework.can_resubmit && isReviewed;

  const showForm = !hasSubmission || canResubmit;

  return (
    <div className="flex flex-col w-full gap-4">
      {showForm && (
        <HomeworkAction.Send
          courseId={courseId}
          moduleId={moduleId}
          materialId={materialId}
          assignmentId={homework.submission?.assignment_id ?? homework.id}
          allowedFormats={homework.allowed_formats}
        />
      )}
    </div>
  );
}
