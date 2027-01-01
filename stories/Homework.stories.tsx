import Link from "next/link";
import { spyOn } from "storybook/test";
import { api } from "@/src/shared/api";
import type { Meta } from "@storybook/nextjs-vite";
import { Bell, ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { MaterialList } from "@/src/entity/material";
import { ModuleOutline } from "@/src/pages/course/module-outline";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  HomeworkReviewResult,
  HomeworkSubmissionFormat,
  type HomeworkStudentItemResponseDTO,
  type HomeworkSubmissionResponseDTO,
} from "@/src/shared/api/exports";
import {
  HomeworkActionsBlock,
  HomeworkLoadError,
} from "@/src/widgets/homework-actions-block";
import { SubmissionList } from "@/src/widgets/homework-table";
import { ModalProvider } from "@/src/shared/ui/modal";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { Container } from "@/src/shared/ui/container";
import { SidebarPortal, SidebarProvider } from "@/src/shared/ui/sidebar";
import { H5pActivity } from "@/src/shared/ui/markdown-content/h5p";
import { Typography } from "@/src/shared/ui/typography";
import { Header } from "@/src/widgets/header";

export default {
  beforeEach() {
    const run = spyOn(api.student, "checkCode").mockResolvedValue([
      { hidden: false, status: "passed" },
      { hidden: false, status: "wrong_answer", stdout: "2" },
    ]);
    const submit = spyOn(api.student, "submitHomework").mockImplementation(
      async (_course, _module, _material, id, data) => ({
        ...answer,
        assignment_id: id,
        text_answer: String(data.get("text_answer") ?? ""),
        files: [],
      }),
    );
    const review = spyOn(api.teacher, "reviewHomework").mockImplementation(
      async (_course, _module, _material, _id, id, data) => ({
        ...answer,
        id,
        ...data,
        status: "reviewed" as const,
      }),
    );
    return () => {
      run.mockRestore();
      submit.mockRestore();
      review.mockRestore();
    };
  },
  id: "lesson-homework",
  title: "Обучение/Домашнее задание",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

const pathname = "/catalog/courses/912/91/901";
const example = {
  runtime: { language: "Python", version: "3.12", profile: "default" },
  starter: "a, b = map(int, input().split())\nprint(abs(a + b))",
  public: [
    { stdin: "2 3", stdout: "5" },
    { stdin: "-5 3", stdout: "-2" },
  ],
};

function Lesson({
  children,
  teacher = false,
}: {
  children: ReactNode;
  teacher?: boolean;
}) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <ModalProvider>
        <div className="min-h-screen bg-base-gray">
          <Header>
            <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
              <HeaderNavigation pathname={pathname} role={teacher ? 2 : 1} />
              <Bell className="m-2.5" aria-label="Уведомления" />
              <ProfileRedirect path={pathname} />
            </div>
          </Header>
          <div className="pt-(--header-height)">
            <SidebarProvider>
              <SidebarPortal>
                <ModuleOutline
                  back={
                    <Link
                      href="/catalog/courses/912"
                      className="grid size-11 shrink-0 place-items-center rounded-lg text-dark-gray"
                      aria-label="Вернуться к курсу"
                    >
                      <ChevronLeft size={20} />
                    </Link>
                  }
                  heading={
                    <div className="flex min-w-0 flex-col gap-1 text-dark-gray">
                      <Typography.Caption>Модуль 1</Typography.Caption>
                      <Typography.Subtitle>
                        Программирование
                      </Typography.Subtitle>
                    </div>
                  }
                  title="Программирование"
                  caption="Модуль 1 · Урок 1 из 3"
                  currentTitle="Сумма чисел"
                >
                  <MaterialList
                    linkToHeading
                    courseId={912}
                    moduleId={91}
                    currentId={901}
                    materials={[
                      "Сумма чисел",
                      "Знаки слагаемых",
                      "Ввод данных",
                    ].map((title, index) => ({
                      id: 901 + index,
                      position: 1 + index,
                      title,
                      type: "text",
                    }))}
                  />
                </ModuleOutline>
              </SidebarPortal>
              <Container component="main" className="flex-col gap-6 py-9">
                <Typography.Heading>Сумма чисел</Typography.Heading>
                <div className="@container min-w-0 space-y-5 rounded-2xl bg-white p-6">
                  {children}
                </div>
              </Container>
            </SidebarProvider>
          </div>
        </div>
      </ModalProvider>
    </QueryClientProvider>
  );
}

const task: HomeworkStudentItemResponseDTO = {
  id: 94,
  course_id: 912,
  module_id: 91,
  material_id: 901,
  created_at: "2026-12-12T12:00:00Z",
  deadline: "2027-01-12T12:00:00Z",
  description:
    "Объясните, как получить сумму двух чисел с разными знаками. Приведите пример.",
  allowed_formats: [HomeworkSubmissionFormat.TEXT],
  can_resubmit: false,
};
const programming = {
  ...task,
  id: 92,
  description:
    "Сложите два целых числа и выведите сумму. Числа разделены пробелом.",
  allowed_formats: [HomeworkSubmissionFormat.CODE],
  code_config: example,
};
const answer: HomeworkSubmissionResponseDTO = {
  id: 96,
  assignment_id: 94,
  student_id: 1,
  full_name: "Дарья Соколова",
  group_name: "ПИ-101",
  files: [],
  status: "pending_review",
  submitted_at: task.created_at,
  updated_at: task.created_at,
  text_answer: "Из большего модуля вычтем меньший.",
};
const returned: HomeworkSubmissionResponseDTO = {
  ...answer,
  status: "reviewed",
  review_result: HomeworkReviewResult.NO_CREDIT,
  review_comment:
    "Проверьте случай, когда сумма отрицательная. Знак нужно сохранить.",
};

export const Prototype = () => (
  <Lesson>
    <HomeworkActionsBlock
      student
      executionEnabled
      homework={{
        ...programming,
        can_resubmit: true,
        status: "reviewed",
        submission: {
          ...returned,
          assignment_id: 92,
          text_answer: example.starter,
        },
      }}
    />
  </Lesson>
);
export const ExecutionDisabled = () => (
  <Lesson>
    <HomeworkActionsBlock student homework={programming} />
  </Lesson>
);
export const Written = () => (
  <Lesson>
    <HomeworkActionsBlock student homework={task} />
  </Lesson>
);
export const Pending = () => (
  <Lesson>
    <HomeworkActionsBlock
      student
      homework={{ ...task, status: "pending_review", submission: answer }}
    />
  </Lesson>
);
export const Resubmit = () => (
  <Lesson>
    <HomeworkActionsBlock
      student
      homework={{
        ...task,
        can_resubmit: true,
        status: "reviewed",
        submission: returned,
      }}
    />
  </Lesson>
);
export const Accepted = () => (
  <Lesson>
    <HomeworkActionsBlock
      student
      homework={{
        ...task,
        status: "reviewed",
        submission: {
          ...answer,
          status: "reviewed",
          review_result: HomeworkReviewResult.CREDIT,
          review_comment: "Верно, зачёт.",
        },
      }}
    />
  </Lesson>
);
export const Practice = () => (
  <Lesson>
    <H5pActivity
      activity={{ type: "package", id: "fractions" }}
      autoOpen={false}
    />
    <HomeworkActionsBlock student homework={task} />
  </Lesson>
);
export const Teacher = () => (
  <Lesson teacher>
    <HomeworkActionsBlock student={false} homework={task}>
      <Typography.Subtitle>Сданные работы</Typography.Subtitle>
      <SubmissionList
        homework={task}
        submissions={[
          answer,
          {
            ...answer,
            id: 97,
            full_name: "Александр Чернышёв-Воскресенский",
            status: "reviewed",
            review_result: HomeworkReviewResult.CREDIT,
          },
        ]}
        checkVersion={async () => "current"}
        onReviewed={() => {}}
      />
    </HomeworkActionsBlock>
  </Lesson>
);
export const Unavailable = () => (
  <Lesson>
    <HomeworkLoadError message="Сервис временно недоступен. Попробуйте позже." />
  </Lesson>
);
export const Several = () => (
  <Lesson>
    <HomeworkActionsBlock
      title="Домашнее задание 1 из 2"
      student
      homework={task}
    />
    <HomeworkActionsBlock
      title="Домашнее задание 2 из 2"
      student
      homework={{
        ...task,
        id: 95,
        description: "Прикрепите фото решения.",
        allowed_formats: [HomeworkSubmissionFormat.PHOTO],
      }}
    />
  </Lesson>
);
