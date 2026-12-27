"use client";
import { MessageSquareText } from "lucide-react";
import {
  HomeworkReviewResult,
  type HomeworkResponseDTO,
  type HomeworkStudentItemResponseDTO,
  type HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import { Typography } from "@/src/shared/ui/typography";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { H5pActivity } from "@/src/shared/ui/markdown-content/h5p";
import { CodeExamples } from "./code-examples";

export function submissionStatus(submission: HomeworkSubmissionResponseDTO) {
  if (submission.status === "overdue")
    return { label: "Просрочено", color: "text-red" };
  if (submission.status === "pending_review")
    return { label: "На проверке", color: "text-yellow" };
  if (submission.review_result === HomeworkReviewResult.CREDIT)
    return { label: "Зачёт", color: "text-green" };
  if (submission.review_result === HomeworkReviewResult.NO_CREDIT)
    return { label: "На доработку", color: "text-red" };
  return { label: "Проверено", color: "text-dark-gray" };
}

export function HomeworkDescription({
  homework,
  title = "Домашнее задание",
}: {
  homework: HomeworkStudentItemResponseDTO;
  title?: string;
}) {
  const { submission, deadline } = homework;
  const status = submission ? submissionStatus(submission) : null;
  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
      <div className="space-y-1">
        <Typography.Subtitle component="h2" className="text-balance">
          {title}
        </Typography.Subtitle>
        {deadline && (
          <p className="text-sm text-dark-gray">
            {homework.status === "overdue" ? "Срок истёк " : "Сдать до "}
            <time dateTime={deadline}>
              {new Date(deadline).toLocaleString("ru-RU", {
                timeZone: "UTC",
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
              {" UTC"}
            </time>
          </p>
        )}
      </div>
      {status && (
        <div role="status" className="space-y-1 rounded-xl bg-base-raised p-4">
          <div
            className={"flex items-center gap-2 font-semibold " + status.color}
          >
            {submission?.review_comment && (
              <MessageSquareText size={18} aria-hidden className="shrink-0" />
            )}
            {status.label}
          </div>
          {submission?.review_comment && (
            <p className="whitespace-pre-wrap">{submission.review_comment}</p>
          )}
        </div>
      )}
      <HomeworkPrompt homework={homework} />
    </div>
  );
}

export function HomeworkPrompt({
  homework,
  review = false,
}: {
  homework: HomeworkResponseDTO;
  review?: boolean;
}) {
  const { h5p_activity: lumi, code_config: code } = homework;
  const context = { courseId: homework.course_id, homeworkId: homework.id };
  return (
    <>
      {homework.description && (
        <MarkdownContent
          allowH5p={!lumi}
          h5pContext={context}
          content={homework.description}
          autoOpenH5p={!review}
          taskScope={review ? undefined : `homework:${homework.id}`}
        />
      )}
      {code && <CodeExamples config={code} />}
      {lumi && (
        <H5pActivity
          activity={{ type: "lumi", id: lumi.id, title: lumi.title }}
          context={context}
        />
      )}
    </>
  );
}
