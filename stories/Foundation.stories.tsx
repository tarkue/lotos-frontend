import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { spyOn } from "storybook/test";
import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { api } from "@/src/shared/api";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { mockTeacherSession } from "./teacher-session";
import {
  SidebarNavigation,
  SidebarProvider,
  SidebarPortal,
} from "@/src/shared/ui/sidebar";
import Link from "next/link";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Bell } from "lucide-react";
import { Input } from "@/src/shared/ui/input";
import { Header } from "@/src/widgets/header";
import { Container } from "@/src/shared/ui/container";
import { Button, buttonVariants } from "@/src/shared/ui/button";
import { cn } from "@/src/shared/libs/utils";
import { Footer } from "@/src/widgets/footer";
import {
  HeaderNavigation,
  SessionRetry,
  ProfileRedirect,
} from "@/src/features/header-action";

import { Typography } from "@/src/shared/ui/typography";

export default {
  title: "Foundation",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
const Preview = ({
  profile = false,
  role = 3,
}: {
  profile?: boolean;
  role?: 1 | 2 | 3;
}) => (
  <div className="flex min-h-screen flex-col bg-base-gray">
    <Header>
      <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
        <HeaderNavigation
          pathname={profile ? "/profile/documents" : "/catalog/all"}
          role={role}
        />
        <Link href="/notifications" aria-label="Уведомления">
          <Bell className="m-2.5" />
        </Link>
        <ProfileRedirect
          path={profile ? "/profile/documents" : "/catalog/all"}
        />
      </div>
    </Header>
    <div className="pt-(--header-height)">
      <SidebarProvider>
        {profile && (
          <SidebarPortal>
            <p className="text-sm text-dark-gray">ЛИЧНЫЙ КАБИНЕТ</p>
            <strong>Анна Лотова</strong>
            <SidebarNavigation
              label="Личный кабинет"
              current="/profile/documents"
              items={[
                ["/profile", "Редактировать данные"],
                ["/profile/reset-password", "Смена пароля"],
                ["/profile/documents", "Документы"],
              ]}
            />
            <Button variant="danger" className="mt-4 w-full">
              Выйти из аккаунта
            </Button>
          </SidebarPortal>
        )}
        <Container className="min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col gap-3 p-5 md:px-5 pt-9">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-semibold">
                {profile ? "Документы" : "Каталог курсов"}
              </h1>
              {!profile && (
                <p className="text-dark-gray">
                  Полный список курсов, которые есть на платформе.
                </p>
              )}
            </div>
            {!profile && (
              <div className="flex items-center gap-3 md:max-w-[440px]">
                <Input type="search" aria-label="Поиск" placeholder="Поиск" />
                {role !== 1 && (
                  <Link
                    className={cn(buttonVariants(), "shrink-0")}
                    href="/catalog/versions/new"
                  >
                    Создать
                  </Link>
                )}
              </div>
            )}
          </div>
          {profile ? (
            <div className="rounded-xl bg-white p-5">
              Согласие на практику
              <p className="mt-2 text-dark-gray">
                Скачайте шаблон, подпишите его и отправьте в формате PDF.
              </p>
            </div>
          ) : null}
        </Container>
        <Footer />
      </SidebarProvider>
    </div>
  </div>
);

export const Prototype = () => <Preview />;
export const Documents = () => <Preview profile />;

export const Teacher = () => <Preview role={2} />;
export const Student = () => <Preview role={1} />;

export const SessionFailure = () => (
  <div className="min-h-screen bg-base-gray">
    <Header>
      <div className="flex min-w-0 items-center gap-1">
        <HeaderNavigation pathname="/login" />
        <SessionRetry loading={false} onRetry={() => undefined} />
      </div>
    </Header>
    <div className="pt-(--header-height)">
      <Container className="flex-col items-center py-6">
        <div className="flex w-full max-w-[500px] flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6">
          <Typography.Heading className="text-center">
            Вход в личный кабинет
          </Typography.Heading>
          <p className="text-center text-dark-gray">Школа Лотос</p>
          <Input label="Почта" type="email" defaultValue="anna@example.test" />
          <Input
            label="Пароль"
            type="password"
            autoComplete="current-password"
          />
          <p role="alert" className="rounded-lg bg-status-error p-3 text-red">
            Не удалось проверить сессию. Попробуйте ещё раз.
          </p>
          <Button>Вход</Button>
        </div>
      </Container>
    </div>
  </div>
);

function SidebarPreview({ title }: { title: string }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <SidebarProvider>
          <TeacherCourseSidebar courseId={42} title={title} />
          <Container className="p-5">Разделы курса</Container>
        </SidebarProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export const CourseSections: StoryObj<typeof SidebarPreview> = {
  args: { title: "Инженерный чертёж: три вида детали" },
  parameters: { nextjs: { navigation: { pathname: "/catalog/bank/42" } } },
  beforeEach() {
    const restoreTeacher = mockTeacherSession();
    const versions = spyOn(api, "request").mockResolvedValue([]);
    return () => {
      versions.mockRestore();
      restoreTeacher();
    };
  },
  render: (args) => <SidebarPreview {...args} />,
};

export const CourseJournal: StoryObj<typeof SidebarPreview> = {
  ...CourseSections,
  parameters: { nextjs: { navigation: { pathname: "/catalog/journal/42" } } },
};
