"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { useExam, type ExamIds } from "../hooks/use-exam";
import { examError } from "../models/conditions";
import { Attempt } from "./attempt";
import { History, Rules, TestSummary } from "./test-summary";
import { Result } from "./result";

type ExamProps = { ids: ExamIds; navigation: ReactNode };
export function TestUnavailable({
  navigation,
  message = "Прохождение теста доступно только ученикам.",
  retry = false,
}: {
  navigation: ReactNode;
  message?: string;
  retry?: boolean;
}) {
  return (
    <>
      {navigation}
      <div className="my-9 space-y-3 rounded-2xl bg-base p-5">
        <p role="alert">{message}</p>
        {retry && (
          // Recheck module access with current cookies before mounting the exam.
          // A soft refresh can leave the previous error screen mounted.
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Повторить
          </Button>
        )}
      </div>
    </>
  );
}

export function TestFormWrapper(props: ExamProps) {
  const { user, isLoading } = useAuth();
  if (isLoading)
    return (
      <p role="status" className="py-9">
        Проверяем доступ…
      </p>
    );
  if (!user || user.role_id !== RoleType.STUDENT)
    return <TestUnavailable navigation={props.navigation} />;
  const account = user.id + ":" + (api.auth.tokenStorage.getSessionId() ?? "");
  return <Exam key={account} account={account} {...props} />;
}

function Exam({ ids, navigation, account }: ExamProps & { account: string }) {
  const exam = useExam(ids, account);
  const {
    test,
    screen,
    loading,
    busy,
    error,
    refresh,
    used,
    previewError,
    historyError,
  } = exam;
  const heading = useRef<HTMLHeadingElement>(null);
  const active = screen.kind === "attempt";
  const { beforeOpen, remaining } = exam;
  const exhausted =
    test?.rules.max_attempts != null &&
    used >= test.rules.max_attempts &&
    !test.attempt_id;
  const unavailable = beforeOpen
    ? "Тест ещё не открыт"
    : remaining === 0
      ? test?.attempt_id
        ? "Время попытки истекло"
        : "Тест закрыт"
      : exhausted
        ? "Попытки исчерпаны"
        : !test?.num_questions
          ? "В тесте пока нет вопросов"
          : null;
  const pending = screen.kind === "conditions" && loading;
  const showConditions = !previewError && (!!test?.attempt_id || !historyError);
  useEffect(() => {
    if (
      pending ||
      busy ||
      (screen.kind === "attempt" && (error || screen.separate))
    )
      return;
    const control =
      screen.kind === "conditions" && screen.focus
        ? document.getElementById(screen.focus)
        : null;
    if (control) {
      control.focus();
      return;
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, pending, busy, error]);

  return (
    <>
      {!active && navigation}
      <div className="flex w-full min-w-0 flex-col gap-5 pb-8 pt-5 [overflow-wrap:anywhere] md:pt-9 [&_.katex]:inline-block [&_.katex]:max-w-full [&_.katex]:overflow-x-auto [&_.katex]:align-middle">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <div className="min-w-0">
            {active && (
              <p className="text-sm text-dark-gray">
                {screen.number
                  ? "Попытка №" + screen.number
                  : "Текущая попытка"}
              </p>
            )}
            <h1
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-32 text-2xl font-semibold outline-none md:text-3xl"
            >
              {(screen.kind === "result"
                ? screen.result?.test_title
                : undefined) ??
                test?.title ??
                exam.attempts[0]?.test_title ??
                "Тест"}
            </h1>
          </div>
          {active && remaining !== 0 && (
            <Button
              variant="ghost"
              disabled={busy}
              className="text-primary-hover hover:underline"
              onClick={refresh}
            >
              <ArrowLeft size={18} aria-hidden />К условиям
            </Button>
          )}
        </div>
        {error && !active && (
          <p role="alert" className="rounded-xl bg-status-error p-4 text-red">
            {error}
          </p>
        )}
        {screen.kind === "result" ? (
          <>
            {screen.notice &&
              (!screen.result || screen.notice !== "Ответы приняты.") && (
                <p role="status">{screen.notice}</p>
              )}
            {screen.result ? (
              <Result
                result={screen.result}
                conditions={screen.conditions}
                feedback={screen.feedback}
                back={refresh}
              />
            ) : busy ? (
              <p role="status">Загружаем результат…</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => exam.showResult(screen.id)}>
                  Загрузить результат
                </Button>
                <Button variant="secondary" onClick={refresh}>
                  К попыткам
                </Button>
              </div>
            )}
          </>
        ) : active ? (
          <Attempt
            key={screen.test.attempt_id}
            test={screen.test}
            draftKey={exam.draftKey(screen.test.attempt_id!)}
            busy={busy}
            remaining={remaining}
            error={error}
            separate={screen.separate}
            submit={exam.submit}
            refresh={refresh}
          />
        ) : pending ? (
          <p role="status">Загружаем условия…</p>
        ) : (
          <>
            {previewError && (
              <p role="alert" className="rounded-2xl bg-base p-4">
                {examError(previewError)}
              </p>
            )}
            {historyError && !previewError && (
              <p role="alert">
                Не удалось загрузить попытки. {getApiErrorMessage(historyError)}
              </p>
            )}
            {test && showConditions && (
              <TestSummary
                test={test}
                left={remaining}
                used={used}
                activeNumber={exam.activeNumber}
              >
                {unavailable ? (
                  <p role="status" className="font-semibold">
                    {unavailable}
                  </p>
                ) : (
                  <Button
                    id="exam-start"
                    className="h-auto min-h-11 w-full scroll-mt-28 whitespace-normal px-3 py-2 sm:w-auto sm:px-5"
                    loading={busy}
                    onClick={exam.start}
                  >
                    {test.attempt_id ? "Продолжить попытку" : "Начать попытку"}
                  </Button>
                )}
              </TestSummary>
            )}
            {(historyError ||
              previewError ||
              error ||
              (unavailable && !exhausted)) && (
              <Button
                className="self-start"
                variant="secondary"
                disabled={busy}
                onClick={refresh}
              >
                Обновить
              </Button>
            )}
            <div
              className={
                "grid items-start gap-5 " +
                (test && showConditions
                  ? "min-[1160px]:grid-cols-[1.4fr_1fr]"
                  : "")
              }
            >
              {test && !previewError && <Rules test={test} />}
              {exam.historyLoading && <p role="status">Загружаем историю…</p>}
              {!exam.historyLoading && !historyError && (
                <History
                  attempts={exam.attempts}
                  show={exam.showResult}
                  busy={busy}
                />
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
