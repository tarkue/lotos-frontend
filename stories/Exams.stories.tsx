import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { QuestionField } from "@/src/entity/question";
import { AddLesson } from "@/src/features/create-lesson";
import { api } from "@/src/shared/api";
import { QuestionType } from "@/src/shared/api/exports";
import { ModalProvider } from "@/src/shared/ui/modal";
import { Button } from "@/src/shared/ui/button";
import { AttemptSettings, defaults } from "@/src/entity/test";
import {
  Attempt,
  Result,
  TestSummary,
  useRemaining,
} from "@/src/features/test-form/storybook";
export default { title: "Обучение/Экзамены" } satisfies Meta;
export function Settings() {
  const [rules, setRules] = useState({
    ...defaults,
    sample_size: 5 as number | null,
  });
  return (
    <div className="max-w-md space-y-5">
      <AttemptSettings id="exam" total={10} rules={rules} onChange={setRules} />
    </div>
  );
}

const question = {
  id: 12,
  type: QuestionType.SINGLE,
  position: 1,
  text: "Какой объект Солнечной системы совершает полный оборот вокруг Солнца быстрее остальных?",
  options: [
    { id: 2, content: "Венера" },
    { id: 1, content: "Меркурий" },
  ],
  hint_text: "Вспомните порядок планет.",
};
const exam = {
  id: 1,
  title: "Астрономия",
  rules: { ...defaults, max_attempts: 2, shuffle_options: true },
  attempt_id: 2,
  deadline_at: null,
  num_questions: 1,
  time_limit_seconds: 600,
  pass_threshold: 70,
  questions: [question],
};
export function Conditions() {
  return (
    <div className="max-w-80 p-4">
      <TestSummary
        test={{ ...exam, attempt_id: null, questions: [] }}
        left={null}
      />
    </div>
  );
}
export function MobileAttempt() {
  const [deadline] = useState(() =>
    new Date(Date.now() + 600000).toISOString(),
  );
  const { remaining } = useRemaining(deadline);
  const [done, setDone] = useState(false);
  return (
    <div className="max-w-80 p-4 [overflow-wrap:anywhere]">
      {done ? (
        <Button onClick={() => setDone(false)}>Попробовать снова</Button>
      ) : (
        <Attempt
          remaining={remaining}
          test={{
            ...exam,
            deadline_at: deadline,
            num_questions: 2,
            questions: [
              question,
              {
                id: 13,
                type: QuestionType.TEXT,
                text: "Как называется спутник Земли?",
                options: [],
                position: 2,
              },
            ],
          }}
          busy={false}
          submit={() => setDone(true)}
          refresh={() => setDone(false)}
        />
      )}
    </div>
  );
}
export function HiddenReview() {
  return (
    <div className="max-w-80 p-4">
      <Result
        result={{
          attempt_id: 2,
          test_id: 1,
          test_title: exam.title,
          attempt_number: 1,
          started_at: "2026-01-01T00:00:00Z",
          total_questions: 1,
          score: 0,
          passed: false,
          questions_results: [
            {
              question_id: 12,
              question_text: question.text,
              options: question.options,
              student_answer: { selected_option_ids: [2] },
              is_correct: null,
              hint_used: false,
              correct_option_ids: null,
              partial_score: null,
              hint_text: null,
            },
          ],
        }}
      />
    </div>
  );
}

export function MixedResume() {
  return (
    <TestSummary
      test={{
        ...exam,
        num_questions: 3,
        questions: [
          question,
          {
            ...question,
            id: 99,
            position: 2,
            type: QuestionType.TEXT,
            options: [],
          },
          { ...question, id: 100, position: 3 },
        ],
      }}
      left={428}
      activeNumber={1}
    >
      <Button>Продолжить попытку</Button>
    </TestSummary>
  );
}

export function AnswerField() {
  const [answer, setAnswer] = useState({ value: "Меркурий", checked: true });
  return (
    <div className="max-w-md">
      <QuestionField
        label="Вариант ответа 1"
        {...answer}
        onChange={(value, checked) => setAnswer({ value, checked })}
      />
    </div>
  );
}

function lessonStory(pending: boolean): StoryObj {
  return {
    render: () => (
      <ModalProvider>
        <AddLesson
          module={{ id: 72, course_id: 71, title: "Астрономия", position: 1 }}
        />
      </ModalProvider>
    ),
    beforeEach: () => {
      const mock = spyOn(api.teacher, "createMaterial").mockImplementation(
        () => new Promise<never>(() => {}),
      );
      return () => mock.mockRestore();
    },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      await userEvent.click(
        canvas.getByRole("button", { name: "Создать урок" }),
      );
      await userEvent.type(
        await canvas.findByPlaceholderText("Название урока"),
        "Наблюдения",
      );
      await userEvent.click(canvas.getByText("Текстовый материал"));
      await userEvent.click(canvas.getByRole("button", { name: "Далее" }));
      const editor = await canvas.findByRole("textbox", {
        name: "Текст блока",
      });
      await userEvent.click(editor);
      await userEvent.keyboard("Солнце освещает Луну.");
      const save = canvas.getByRole("button", { name: "Сохранить" });
      await expect(save).toBeEnabled();
      if (pending) {
        await userEvent.click(save);
        await expect(await canvas.findByText("Сохраняем урок…")).toBeVisible();
        await expect(save).toBeDisabled();
      } else {
        await userEvent.click(
          await canvas.findByRole("button", { name: "Добавить элемент" }),
        );
        await expect(
          await canvas.findByRole("option", { name: "Заголовок 1" }),
        ).toHaveFocus();
      }
    },
  };
}

export const InsertMenu = lessonStory(false);
export const SavingLesson = lessonStory(true);
