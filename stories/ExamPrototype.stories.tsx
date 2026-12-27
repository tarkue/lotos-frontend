import { useState, type ReactNode } from "react";
import type { Meta } from "@storybook/nextjs-vite";
import { ArrowLeft, Bell } from "lucide-react";
import { Header } from "@/src/widgets/header";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { SidebarProvider } from "@/src/shared/ui/sidebar";
import { Container } from "@/src/shared/ui/container";
import { Button } from "@/src/shared/ui/button";
import { Link } from "@/src/shared/ui/link";
import { Footer } from "@/src/widgets/footer";
import { defaults } from "@/src/entity/test";
import {
  Attempt as AttemptForm,
  Result,
  TestNavigation,
  TestSummary,
  History,
  Rules,
  useRemaining,
  reviewConditions,
} from "@/src/features/test-form/storybook";
import { QuestionType } from "@/src/shared/api/exports";
import type {
  TestForStudentDTO,
  TestResultResponseDTO,
} from "@/src/shared/api/exports";

export default {
  title: "Обучение/Тест в уроке",
  id: "exam-prototype",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

const path = "/catalog/courses/71/72/73/74";
const test: TestForStudentDTO = {
  id: 74,
  title: "Солнечная система",
  attempt_id: 88,
  deadline_at: null,
  time_limit_seconds: 900,
  pass_threshold: 70,
  num_questions: 3,
  rules: {
    ...defaults,
    shuffle_options: true,
    shuffle_questions: true,
    max_attempts: 2,
    sample_size: 3,
    closes_at: "2032-06-01T12:00:00Z",
    correct_answers: "after_close",
    mistakes: "after_finish",
  },
  questions: [
    {
      id: 75,
      type: QuestionType.SINGLE,
      text: "Какая планета ближе всего к Солнцу?",
      position: 1,
      options: [
        { id: 77, content: "Венера" },
        { id: 76, content: "Меркурий" },
      ],
      hint_text: "Это самая маленькая планета.",
    },
    {
      id: 82,
      type: QuestionType.TEXT,
      text: "Как называется спутник Земли?",
      position: 2,
      options: [],
    },
    {
      id: 79,
      type: QuestionType.MULTIPLE,
      text: "Какие планеты относятся к газовым гигантам?",
      position: 3,
      options: [
        { id: 81, content: "Юпитер" },
        { id: 83, content: "Земля" },
        { id: 80, content: "Сатурн" },
      ],
    },
  ],
};
const previous = {
  id: 78,
  test_id: 74,
  test_title: test.title,
  attempt_number: 1,
  started_at: "2032-05-12T11:20:00Z",
  finished_at: "2032-05-12T11:30:00Z",
  score: 33,
  passed: false,
};
const result: TestResultResponseDTO = {
  ...previous,
  attempt_id: 88,
  attempt_number: 2,
  started_at: "2032-05-13T10:00:00Z",
  finished_at: "2032-05-13T10:09:00Z",
  score: 67,
  total_questions: 3,
  questions_results: test.questions.map((question, i) => ({
    question_id: question.id,
    question_text: question.text,
    options: question.options,
    student_answer:
      i === 1
        ? { text: "Луна" }
        : { selected_option_ids: i === 0 ? [76] : [81, 80] },
    hint_used: i === 0,
    is_correct: i !== 1,
    partial_score: i === 1 ? 0 : 100,
    correct_option_ids: null,
    hint_text: null,
  })),
};
function Layout({
  children,
  running,
  back,
}: {
  children: ReactNode;
  running?: boolean;
  back: () => void;
}) {
  return (
    <div className="min-h-screen bg-base-gray">
      <Header>
        <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
          <HeaderNavigation pathname={path} role={1} />
          <Link href="/notifications" aria-label="Уведомления">
            <Bell className="m-2.5" />
          </Link>
          <ProfileRedirect path={path} />
        </div>
      </Header>
      <div className="pt-(--header-height)">
        <SidebarProvider>
          {!running && (
            <TestNavigation
              ids={[71, 72, 73, 74]}
              position={1}
              moduleTitle="Астрономия"
            />
          )}
          <Container
            component="main"
            className="min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col gap-5 pt-5 pb-8 [overflow-wrap:anywhere] md:pt-9"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <div>
                {running && (
                  <p className="text-sm text-dark-gray">Попытка №2</p>
                )}
                <h1 className="text-2xl font-semibold md:text-3xl">
                  {test.title}
                </h1>
              </div>
              {running && (
                <Button
                  variant="ghost"
                  className="text-primary-hover"
                  onClick={back}
                >
                  <ArrowLeft size={18} />К условиям
                </Button>
              )}
            </div>
            {children}
          </Container>
          <Footer />
        </SidebarProvider>
      </div>
    </div>
  );
}
type State =
  | "ready"
  | "running"
  | "review"
  | "completed"
  | "expired"
  | "retry"
  | "sent"
  | "history"
  | "resume"
  | "separate";
function Scenario({ initial }: { initial: State }) {
  const [state, setState] = useState(initial);
  const [deadline, setDeadline] = useState(() =>
    new Date(Date.now() + 768000).toISOString(),
  );
  const { remaining } = useRemaining(deadline);
  const active =
    state === "running" ||
    state === "retry" ||
    state === "expired" ||
    state === "separate";
  const back = () => {
    if (initial === "completed" || initial === "review") setState("completed");
    else setState(active && state !== "expired" ? "resume" : "ready");
  };
  return (
    <Layout running={active} back={back}>
      {active ? (
        <AttemptForm
          test={{ ...test, deadline_at: deadline }}
          remaining={state === "expired" ? 0 : remaining}
          busy={false}
          separate={state === "separate"}
          error={
            state === "retry"
              ? "Сервис временно недоступен. Попробуйте позже."
              : undefined
          }
          refresh={back}
          submit={() => setState("sent")}
          draftKey={"storybook:exam:88:" + initial}
        />
      ) : state === "resume" ? (
        <>
          <p role="alert">
            Не удалось загрузить попытки. Сервис временно недоступен. Попробуйте
            позже.
          </p>
          <TestSummary
            test={{ ...test, deadline_at: deadline }}
            left={remaining}
          >
            <Button onClick={() => setState("running")}>
              Продолжить попытку
            </Button>
          </TestSummary>
          <Rules test={test} />
        </>
      ) : state === "completed" ? (
        <History
          attempts={[
            {
              ...previous,
              id: result.attempt_id,
              attempt_number: result.attempt_number,
              score: result.score,
              started_at: result.started_at,
              finished_at: result.finished_at,
            },
            previous,
          ]}
          show={(id) =>
            setState(id === result.attempt_id ? "review" : "history")
          }
          busy={false}
        />
      ) : state === "review" ? (
        <Result
          result={result}
          conditions={reviewConditions(test)}
          back={back}
        />
      ) : state === "sent" ? (
        <>
          <p role="status">Ответы приняты. Загружаем результат…</p>
          <Button onClick={back}>К попыткам</Button>
        </>
      ) : state === "history" ? (
        <Result
          result={{
            ...result,
            ...previous,
            score: 33,
            attempt_id: 78,
            questions_results: result.questions_results.map((q) => ({
              ...q,
              is_correct: null,
              partial_score: null,
            })),
          }}
          back={back}
        />
      ) : (
        <>
          <TestSummary
            test={{ ...test, attempt_id: null, questions: [] }}
            used={1}
            left={null}
          >
            <Button
              className="w-full sm:w-auto"
              onClick={() => {
                setDeadline(new Date(Date.now() + 900000).toISOString());
                setState("running");
              }}
            >
              Начать попытку
            </Button>
          </TestSummary>
          <div className="grid items-start gap-5 min-[1160px]:grid-cols-[1.4fr_1fr]">
            <Rules test={test} />
            <History
              attempts={[previous]}
              show={() => setState("history")}
              busy={false}
            />
          </div>
        </>
      )}
    </Layout>
  );
}
export const Preview = () => <Scenario initial="ready" />;
export const Attempt = () => <Scenario initial="running" />;
export const Review = () => <Scenario initial="review" />;
export const ReviewHistory = () => <Scenario initial="completed" />;
export const Expired = () => <Scenario initial="expired" />;
export const Retry = () => <Scenario initial="retry" />;
export const AwaitingResult = () => <Scenario initial="sent" />;
export const UnavailableHistory = () => <Scenario initial="resume" />;
export const SavedAnswers = () => <Scenario initial="separate" />;
