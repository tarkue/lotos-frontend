import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import type {
  TestForStudentDTO,
  SubmitTestRequestDTO,
  TestResultResponseDTO,
} from "@/src/shared/api/exports";
import { useRemaining } from "./use-remaining";
import { clearDraft } from "../models/draft";
import { examError } from "../models/conditions";
import {
  createReviewHistory,
  reviewConditions,
  type ReviewConditions,
} from "../models/review";

export type ExamIds = [number, number, number, number];
type ResultContext = {
  conditions?: ReviewConditions;
  feedback?: string;
  notice?: string;
};
type Screen =
  | { kind: "conditions"; focus?: string }
  | {
      kind: "attempt";
      test: TestForStudentDTO;
      number?: number;
      separate?: boolean;
    }
  | (ResultContext & {
      kind: "result";
      id: number;
      result?: TestResultResponseDTO;
    });

const options = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  gcTime: 0,
} as const;

// The legacy per-question API will not overwrite a saved answer.
// Only switch submission mode after the student confirms the warning.
async function finishSavedAttempt(
  ids: ExamIds,
  id: number,
  data: SubmitTestRequestDTO,
) {
  try {
    return await api.student.finishTest(...ids, id);
  } catch (cause) {
    if (
      !isAxiosError(cause) ||
      cause.response?.status !== 400 ||
      !String(cause.response.data?.detail).startsWith(
        "You must answer all questions. Answered:",
      )
    )
      throw cause;
  }
  for (const answer of data.answers) {
    try {
      await api.student.submitAnswer(...ids, id, answer);
    } catch (cause) {
      if (
        !isAxiosError(cause) ||
        cause.response?.status !== 400 ||
        cause.response.data?.detail !==
          "You have already answered this question"
      )
        throw cause;
    }
  }
  return api.student.finishTest(...ids, id);
}

export function useExam(ids: ExamIds, account: string) {
  const preview = useQuery({
    ...options,
    queryKey: ["exam", account, ...ids],
    queryFn: () => api.student.getTest(...ids),
  });
  const history = useQuery({
    ...options,
    queryKey: ["exam-history", account, ...ids],
    queryFn: () => api.student.getMyTestAttempts(...ids),
  });
  const [screen, setScreen] = useState<Screen>({ kind: "conditions" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [review] = useState(createReviewHistory);
  const prefix = ["exam", account, ...ids].join(":") + ":";
  const draftKey = (id: number) => prefix + id;
  useEffect(() => {
    for (const item of history.data ?? []) {
      if (item.finished_at) clearDraft(prefix + item.id);
    }
  }, [history.data, prefix]);
  const attempts = history.data ?? [];
  const used = attempts.reduce((max, a) => Math.max(max, a.attempt_number), 0);
  const test = screen.kind === "attempt" ? screen.test : preview.data;
  const { beforeOpen, remaining } = useRemaining(
    test?.attempt_id ? test.deadline_at : (test?.rules.closes_at ?? null),
    test?.attempt_id ? null : (test?.rules.opens_at ?? null),
  );
  // A local clock change must never discard an active draft. Let the API confirm expiry.
  const expiredId =
    remaining === 0 && screen.kind !== "result" ? test?.attempt_id : null;
  useEffect(() => {
    if (!expiredId || busy) return;
    let current = true;
    api.student.getTestResult(expiredId).then(
      () => {
        if (current) clearDraft(prefix + expiredId);
      },
      () => {
        /* An unfinished attempt or network error cannot confirm expiry. */
      },
    );
    return () => {
      current = false;
    };
  }, [busy, expiredId, prefix]);
  const loading =
    preview.isFetching || (!test?.attempt_id && history.isFetching);
  const activeNumber = attempts.find(
    (a) => a.id === test?.attempt_id,
  )?.attempt_number;
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(examError(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function refresh() {
    if (pending.current) return;
    const focus =
      screen.kind === "result"
        ? "exam-attempt-" + screen.id
        : screen.kind === "attempt"
          ? "exam-start"
          : undefined;
    setScreen({ kind: "conditions", focus });
    setError("");
    void preview.refetch();
    void history.refetch();
  }
  function start() {
    if (!test || loading) return;
    void run(async () => {
      let variant = test;
      let number = activeNumber;
      if (test.attempt_id) {
        const next = await preview.refetch();
        if (next.error) throw next.error;
        if (next.data?.attempt_id !== test.attempt_id) {
          void history.refetch();
          const result = await api.student.getTestResult(test.attempt_id);
          clearDraft(draftKey(test.attempt_id));
          displayResult(result, { conditions: reviewConditions(test) });
          return;
        }
        variant = next.data;
      } else {
        let started;
        let failure;
        try {
          started = await api.student.startTest(...ids);
        } catch (cause) {
          const status = isAxiosError(cause)
            ? cause.response?.status
            : undefined;
          if (status && status < 500 && status !== 400) throw cause;
          failure = cause;
        }
        // The start may have committed before the response was lost. Only repeat GET.
        const next = await preview.refetch();
        if (
          next.error ||
          !next.data?.attempt_id ||
          (started && next.data.attempt_id !== started.id)
        ) {
          if (failure) throw failure;
          setError("Обновите условия, чтобы продолжить попытку.");
          return;
        }
        variant = next.data;
        number = started?.attempt_number;
      }
      if (
        !variant.questions.length ||
        variant.num_questions !== variant.questions.length
      ) {
        setError("Не удалось получить все вопросы. Обновите условия.");
        return;
      }
      setScreen({ kind: "attempt", test: variant, number });
    });
  }

  function displayResult(
    result: TestResultResponseDTO,
    context?: ResultContext,
  ) {
    setScreen({
      kind: "result",
      id: result.attempt_id,
      result,
      notice: context?.notice,
      feedback: context?.feedback,
      conditions: review.forResult(prefix, result, context?.conditions),
    });
  }

  function showResult(id: number) {
    void run(async () => {
      const result = await api.student.getTestResult(id);
      displayResult(result, screen.kind === "result" ? screen : undefined);
    });
  }
  function submit(data: SubmitTestRequestDTO) {
    if (screen.kind !== "attempt" || !screen.test.attempt_id) return;
    const { test } = screen;
    const id = screen.test.attempt_id;
    if (test.deadline_at && Date.parse(test.deadline_at) <= Date.now()) return;
    void run(async () => {
      let feedback;
      const conditions = reviewConditions(test);
      let notice = "Ответы приняты.";
      let result;
      try {
        const response = screen.separate
          ? await finishSavedAttempt(ids, id, data)
          : await api.student.submitAnswerAll(...ids, id, data, true);
        // The user may leave or reload before the first result GET succeeds.
        if (response.id === id && response.test_id === test.id)
          review.remember(prefix, id, response.started_at, conditions);
        feedback = [
          response.blocked || response.message?.includes("исчерпаны")
            ? response.message
            : null,
          response.feedback_text,
        ]
          .filter(Boolean)
          .join("\n");
      } catch (cause) {
        const conflict =
          isAxiosError(cause) && cause.response?.status === 409
            ? cause.response.data?.detail
            : null;
        if (
          conflict ===
          "Уже сохранены отдельные ответы. Завершите попытку через finish"
        ) {
          setScreen({ ...screen, separate: true });
          return;
        }
        if (
          isAxiosError(cause) &&
          cause.response?.status === 400 &&
          cause.response.data?.detail === "Test already finished"
        ) {
          notice = "Попытка уже завершена. Новые ответы не отправлены.";
        } else if (conflict === "Время попытки истекло") {
          notice = "Время попытки истекло. Сервер не принял ответы.";
        } else {
          result = await api.student.getTestResult(id).catch(() => null);
          if (!result) throw cause;
        }
      }
      clearDraft(draftKey(id));
      const context = { conditions, feedback, notice };
      if (!result) {
        setScreen({ kind: "result", id, ...context });
        result = await api.student.getTestResult(id);
      }
      displayResult(result, context);
    });
  }
  return {
    test,
    attempts,
    used,
    screen,
    error,
    busy,
    loading,
    draftKey,
    activeNumber,
    historyLoading: history.isFetching,
    beforeOpen,
    remaining,
    previewError: preview.error,
    historyError: history.error,
    refresh,
    start,
    showResult,
    submit,
  };
}
