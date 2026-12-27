"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import {
  canAnswerHomework,
  HomeworkDescription,
  SubmissionContent,
} from "@/src/entity/homework";
import { CodeSolution } from "@/src/features/code-homework";
import { HomeworkSubmissionAction } from "@/src/features/homework-action";
import {
  HomeworkSubmissionFormat,
  type HomeworkStudentItemResponseDTO,
  type HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { tokenStorage } from "@/src/shared/api/utils/cookie-store";
import { Button } from "@/src/shared/ui/button";
import { cn } from "@/src/shared/libs/utils";

export function LessonAssignments({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated === false) return null;
  // Resolving the profile must not remount a submission form or request a second Lumi ticket.
  return (
    <div
      key={tokenStorage.getSessionId()}
      className="mb-5 grid min-w-0 gap-6 divide-y divide-base-border [&>section:not(:last-child)]:pb-6"
    >
      {children}
    </div>
  );
}

export function HomeworkLoadError({
  message,
  submissions = false,
}: {
  message: string;
  submissions?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="mb-5 space-y-3">
      <p role="alert" className="text-red">
        {submissions
          ? "Не удалось загрузить работы."
          : "Не удалось загрузить задания."}{" "}
        {message}
      </p>
      <Button
        variant="secondary"
        loading={pending}
        onClick={() => start(() => router.refresh())}
      >
        Повторить
      </Button>
    </div>
  );
}

export function HomeworkActionsBlock({
  homework,
  student,
  executionEnabled = false,
  title = "Домашнее задание",
  children,
}: {
  homework: HomeworkStudentItemResponseDTO;
  student: boolean;
  executionEnabled?: boolean;
  title?: string;
  children?: ReactNode;
}) {
  const router = useRouter();
  const revision = homework.submission?.updated_at;
  const [submitted, setSubmitted] = useState<{
    revision?: string;
    answer: HomeworkSubmissionResponseDTO;
  }>();
  const receipt =
    submitted?.revision === revision ? submitted?.answer : undefined;
  const result = useRef<HTMLDivElement>(null);
  const current = receipt
    ? {
        ...homework,
        submission: receipt,
        status: receipt.status,
        can_resubmit: false,
      }
    : homework;
  const { submission, code_config, h5p_activity, allowed_formats } = current;
  const canAnswer = canAnswerHomework(current);
  const regular =
    student &&
    !h5p_activity &&
    !code_config &&
    !allowed_formats.includes(HomeworkSubmissionFormat.CODE);
  return (
    <section aria-label={title} className="@container min-w-0 space-y-5">
      <div
        className={cn(
          "grid min-w-0 gap-5",
          student &&
            code_config &&
            "@3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl:gap-8",
        )}
      >
        <HomeworkDescription homework={current} title={title} />
        {student && code_config && (
          <CodeSolution
            homework={current}
            executionEnabled={executionEnabled}
          />
        )}
        {student &&
          !code_config &&
          !h5p_activity &&
          allowed_formats.includes(HomeworkSubmissionFormat.CODE) && (
            <p role="status">
              Не удалось получить параметры задания по программированию.
            </p>
          )}
        {regular &&
          submission &&
          (!canAnswer || submission.files.length > 0) && (
            <div
              ref={result}
              tabIndex={-1}
              className="scroll-mt-[calc(var(--header-height)+1rem)] rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
            >
              <SubmissionContent submission={submission} />
            </div>
          )}
        {regular && canAnswer && (
          <HomeworkSubmissionAction
            homework={current}
            onSuccess={(answer) => {
              setSubmitted({ revision, answer });
              requestAnimationFrame(() => {
                if (document.activeElement === document.body)
                  result.current?.focus();
              });
              router.refresh();
            }}
          />
        )}
      </div>
      {children}
    </section>
  );
}
