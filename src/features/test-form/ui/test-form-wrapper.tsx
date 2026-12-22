"use client";
import { useRemaining } from "./use-remaining";
import { useState, useEffect, useRef } from "react";
import { isAxiosError } from "axios";
import { useQuery } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import type {
  TestResultResponseDTO,
  SubmitTestRequestDTO,
} from "@/src/shared/api/dto/student.dto";
import { Button } from "@/src/shared/ui/button";
import { Attempt } from "./attempt";
import { Result, TestSummary } from "./test-summary";

function examError(error: unknown) {
  const detail = isAxiosError(error) ? error.response?.data?.detail : null;
  if (typeof detail === "string") {
    if (
      [
        "Тест ещё не открыт",
        "Приём ответов завершён",
        "Попытки исчерпаны",
      ].includes(detail)
    )
      return detail;
    const prefix = "You are blocked from taking this test until ";
    if (detail.startsWith(prefix)) {
      const until = new Date(detail.slice(prefix.length).replace(" ", "T"));
      return Number.isNaN(until.getTime())
        ? "Сделайте перерыв перед следующей попыткой."
        : "Следующая попытка доступна с " + until.toLocaleString("ru") + ".";
    }
    if (detail.startsWith("You have an active test attempt"))
      return "Попытка уже начата. Обновите условия, чтобы продолжить.";
  }
  return getApiErrorMessage(error);
}
const options = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  gcTime: 0,
} as const;
export function TestFormWrapper({
  ids,
}: {
  ids: [number, number, number, number];
}) {
  const preview = useQuery({
    ...options,
    queryKey: ["exam", ...ids],
    queryFn: () => api.student.getTest(...ids),
  });
  const history = useQuery({
    ...options,
    queryKey: ["exam-history", ...ids],
    queryFn: () => api.student.getMyTestAttempts(...ids),
  });
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TestResultResponseDTO>();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const test = preview.data;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [running, result]);
  const { beforeOpen, remaining: untilClose } = useRemaining(
    test?.attempt_id ? test.deadline_at : (test?.rules.closes_at ?? null),
    test?.attempt_id ? null : (test?.rules.opens_at ?? null),
  );
  const unavailable = beforeOpen
    ? "Тест ещё не открыт"
    : untilClose === 0
      ? test?.attempt_id
        ? "Время попытки истекло"
        : "Тест закрыт"
      : null;
  const attempts = history.data ?? [];
  const exhausted =
    test?.rules.max_attempts != null &&
    attempts.some((a) => a.attempt_number >= test.rules.max_attempts!);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(examError(e));
    } finally {
      setBusy(false);
    }
  }
  function refresh() {
    setRunning(false);
    setResult(undefined);
    setFeedback("");
    setError("");
    void preview.refetch();
    void history.refetch();
  }
  function start() {
    if (!test || unavailable) return;
    void run(async () => {
      if (!test.attempt_id) {
        const attempt = await api.student.startTest(...ids);
        const next = await preview.refetch();
        if (next.error) throw next.error;
        if (next.data?.attempt_id !== attempt.id) {
          setError("Обновите условия, чтобы продолжить попытку.");
          return;
        }
      }
      setRunning(true);
    });
  }
  function submit(data: SubmitTestRequestDTO) {
    const id = test?.attempt_id;
    if (!id) return;
    void run(async () => {
      let response;
      try {
        response = await api.student.submitAnswerAll(...ids, id, data, true);
      } catch (cause) {
        // Сервер мог принять ответы до разрыва соединения.
        if (
          isAxiosError(cause) &&
          cause.response?.status === 409 &&
          cause.response.data?.detail === "Время попытки истекло"
        ) {
          setRunning(false);
          setFeedback("Время попытки истекло. Сервер не принял ответы.");
          setResult(await api.student.getTestResult(id));
          return;
        }
        const saved = await api.student.getTestResult(id).catch(() => null);
        if (!saved) throw cause;
        setRunning(false);
        setResult(saved);
        return;
      }
      setRunning(false);
      setFeedback(
        [response.message, response.feedback_text].filter(Boolean).join("\n"),
      );
      void history.refetch();
      void preview.refetch();
      setResult(await api.student.getTestResult(id));
    });
  }
  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 rounded-2xl bg-base p-4 [overflow-wrap:anywhere] sm:p-8">
      <h1
        ref={heading}
        tabIndex={-1}
        className="scroll-mt-28 text-2xl font-semibold outline-none"
      >
        {result?.test_title ?? test?.title ?? "Тест"}
      </h1>
      {error && !running && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      {feedback && <p className="whitespace-pre-wrap">{feedback}</p>}
      {result ? (
        <>
          <Result result={result} />
          <Button onClick={refresh} variant="muted">
            К попыткам
          </Button>
        </>
      ) : running && test?.attempt_id ? (
        <Attempt
          remaining={untilClose}
          error={error}
          test={test}
          busy={busy}
          submit={submit}
          refresh={refresh}
        />
      ) : (
        <>
          {preview.isFetching || history.isFetching ? (
            <p role="status">Загружаем условия…</p>
          ) : (
            <>
              {preview.error && <p role="alert">{examError(preview.error)}</p>}
              {history.error && (
                <p role="alert">
                  {getApiErrorMessage(
                    history.error,
                    "Не удалось загрузить попытки.",
                  )}
                </p>
              )}
              {test && !preview.error && (
                <>
                  <TestSummary
                    test={test}
                    left={test.attempt_id ? untilClose : null}
                  />
                  {unavailable ? (
                    <p role="status">{unavailable}</p>
                  ) : exhausted && !test.attempt_id ? (
                    <p role="status">Попытки исчерпаны</p>
                  ) : (
                    <Button variant="primary" loading={busy} onClick={start}>
                      {test.attempt_id
                        ? "Продолжить попытку"
                        : "Начать попытку"}
                    </Button>
                  )}
                </>
              )}
              {(preview.error || history.error || error || unavailable) && (
                <Button disabled={busy} variant="muted" onClick={refresh}>
                  Обновить
                </Button>
              )}
              {attempts
                .filter((a) => a.finished_at)
                .map((a) => (
                  <div key={a.id}>
                    <Button
                      className="min-h-11 h-auto max-w-full whitespace-normal py-2"
                      variant="muted"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setFeedback("");
                          setResult(await api.student.getTestResult(a.id));
                        })
                      }
                    >
                      Попытка №{a.attempt_number} ·{" "}
                      {a.score == null ? "Результат" : a.score + "%"}
                    </Button>
                  </div>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
