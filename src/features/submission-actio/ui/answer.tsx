"use client";
import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { HomeworkPrompt, SubmissionContent } from "@/src/entity/homework";
import { api, getApiErrorMessage } from "@/src/shared/api";
import {
  HomeworkReviewResult,
  type HomeworkResponseDTO,
  type HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import {
  ModalSaveButton,
  useModalDraft,
  useModals,
} from "@/src/shared/ui/modal";
import { RadioField } from "@/src/shared/ui/radio";
import { TextArea } from "@/src/shared/ui/textarea";
import { Typography } from "@/src/shared/ui/typography";

export type CheckSubmission = (
  submission: HomeworkSubmissionResponseDTO,
) => Promise<"current" | "changed" | "missing">;

type ReviewProps = {
  homework: HomeworkResponseDTO;
  submission: HomeworkSubmissionResponseDTO;
  onReviewed: () => void;
  checkVersion: CheckSubmission;
};

function ReviewForm({
  homework,
  submission,
  onReviewed,
  checkVersion,
}: ReviewProps) {
  const [showPrompt, setShowPrompt] = useState(false);
  const promptId = useId();
  const [result, setResult] = useState(submission.review_result ?? null);
  const [comment, setComment] = useState(submission.review_comment ?? "");
  const dirty =
    result !== (submission.review_result ?? null) ||
    comment !== (submission.review_comment ?? "");
  const review = useMutation({
    mutationFn: async (review_result: HomeworkReviewResult) => {
      const version = await checkVersion(submission);
      if (version !== "current") return version;
      return api.teacher.reviewHomework(
        homework.course_id,
        homework.module_id,
        homework.material_id,
        homework.id,
        submission.id,
        { review_result, review_comment: comment.trim() || null },
      );
    },
    retry: false,
    onSuccess: (saved) => {
      if (typeof saved === "string") return;
      close();
      onReviewed();
    },
  });
  const outdated = typeof review.data === "string";
  const close = useModalDraft(dirty, review.isPending);
  return (
    <form
      className="min-w-0 space-y-2 sm:space-y-4 [overflow-wrap:anywhere]"
      onSubmit={(e) => {
        e.preventDefault();
        if (result && dirty && !review.isPending && !outdated)
          review.mutate(result);
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Typography.Body bold>
            {submission.full_name || "Ученик"}
          </Typography.Body>
          <p className="text-sm text-dark-gray">
            {submission.group_name && `${submission.group_name} · `}
            <time dateTime={submission.submitted_at}>
              {new Date(submission.submitted_at).toLocaleDateString("ru-RU", {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit",
              })}
            </time>
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={showPrompt}
          aria-controls={promptId}
          aria-label="Условие задания"
          className="shrink-0 gap-1 px-1 text-sm font-semibold text-primary"
          onClick={() => setShowPrompt((shown) => !shown)}
        >
          Условие{" "}
          <ChevronDown
            aria-hidden
            size={16}
            className={showPrompt ? "rotate-180" : ""}
          />
        </Button>
      </div>
      <div
        id={promptId}
        hidden={!showPrompt}
        className="min-w-0 space-y-3 rounded-xl border border-base-border p-3"
      >
        {showPrompt && <HomeworkPrompt homework={homework} review />}
      </div>
      <SubmissionContent submission={submission} />
      <fieldset
        disabled={review.isPending}
        className="min-w-0 space-y-2 sm:space-y-3"
      >
        <legend className="font-semibold">Результат проверки</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 sm:grid sm:grid-cols-2 [&>label]:w-auto">
          {(
            [
              [HomeworkReviewResult.CREDIT, "Зачёт"],
              [HomeworkReviewResult.NO_CREDIT, "На доработку"],
            ] as const
          ).map(([value, label]) => (
            <RadioField
              key={value}
              field={
                <span className="flex min-h-11 grow items-center pl-1">
                  {label}
                </span>
              }
              name="review_result"
              value={value}
              checked={result === value}
              onChange={() => setResult(value)}
            />
          ))}
        </div>
        <TextArea
          label="Комментарий"
          placeholder="Что получилось и что можно улучшить"
          value={comment}
          rows={2}
          maxLength={5000}
          onChange={(event) => setComment(event.currentTarget.value)}
        />
      </fieldset>
      {outdated && (
        <p role="alert" className="text-red">
          {review.data === "changed"
            ? "Работа изменилась."
            : "Работа больше не на этой странице."}{" "}
          Закройте окно и найдите актуальный ответ в списке.
        </p>
      )}
      {review.isError && (
        <p role="alert" className="text-red">
          {getApiErrorMessage(review.error)}
        </p>
      )}
      <div className="flex justify-end">
        <ModalSaveButton
          type="submit"
          disabled={!result || !dirty || outdated}
          loading={review.isPending}
        >
          Сохранить оценку
        </ModalSaveButton>
      </div>
    </form>
  );
}

export function ReviewSubmission({
  refreshing,
  ...props
}: ReviewProps & { refreshing?: boolean }) {
  const { addModal } = useModals();
  const { submission } = props;
  const label = submission.status === "reviewed" ? "Открыть" : "Проверить";
  return (
    <Button
      type="button"
      variant="secondary"
      aria-label={`${label} работу · ${submission.full_name || "Ученик"}`}
      aria-disabled={refreshing}
      onClick={() =>
        !refreshing &&
        addModal({
          title: "Проверка работы",
          maxWidth: "600px",
          fields: <ReviewForm {...props} />,
        })
      }
    >
      {label}
    </Button>
  );
}
