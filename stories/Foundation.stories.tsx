import Link from "next/link";
import type { Meta } from "@storybook/nextjs-vite";
import { Bell, UserRound } from "lucide-react";
import { Input } from "@/src/shared/ui/input";
import { Logo } from "@/src/shared/ui/logo";
import { Container } from "@/src/shared/ui/container";
import { buttonVariants } from "@/src/shared/ui/button/variants";
import { cn } from "@/src/shared/libs/utils";
import { Footer } from "@/src/widgets/footer";
import { HeaderNavigation } from "@/src/features/header-action";
import { Button } from "@/src/shared/ui/button";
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
    <header className="sticky top-0 z-30 flex h-[73px] shrink-0 items-center justify-between border-b border-base-border bg-white px-3 md:px-6">
      <Link href="/catalog/all">
        <Logo />
      </Link>
      <div className="ml-auto">
        <HeaderNavigation
          pathname={profile ? "/profile/documents" : "/catalog/all"}
          role={role}
        />
      </div>
      <Link href="/notifications" aria-label="Уведомления">
        <Bell className="m-2.5" />
      </Link>
      <Link
        aria-label="Мой профиль"
        href="/profile"
        className={cn(
          "flex items-center min-h-11 px-2",
          profile && "text-primary-hover font-semibold",
        )}
      >
        <UserRound className="sm:hidden" />
        <span className="hidden sm:block">Мой профиль</span>
      </Link>
    </header>
    <div className="flex flex-1 flex-col md:flex-row">
      {profile && (
        <aside className="bg-white p-5 md:w-[333px] md:shrink-0">
          <p className="text-sm text-dark-gray">ЛИЧНЫЙ КАБИНЕТ</p>
          <strong>Анна Лотова</strong>
          <Link href="/profile" className="my-4 block">
            Мой профиль
          </Link>
          <Link
            href="/profile/documents"
            aria-current="page"
            className="font-semibold text-primary-hover"
          >
            Документы
          </Link>
        </aside>
      )}
      <Container className="flex-col gap-3 p-5 md:px-5 pt-9">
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
    </div>
    <Footer />
  </div>
);

export const Prototype = () => <Preview />;
export const Documents = () => <Preview profile />;

export const Teacher = () => <Preview role={2} />;
export const Student = () => <Preview role={1} />;

export const SessionFailure = () => (
  <div className="min-h-screen bg-base-gray">
    <header className="flex h-[73px] items-center justify-between border-b border-base-border bg-white px-3 md:px-6">
      <Link href="/catalog/all">
        <Logo />
      </Link>
      <Button
        variant="secondary"
        size="small"
        aria-label="Повторить проверку сессии"
      >
        Повторить
      </Button>
    </header>
    <Container className="flex-col items-center py-6">
      <div className="flex w-full max-w-[500px] flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6">
        <Typography.Heading className="text-center">
          Вход в личный кабинет
        </Typography.Heading>
        <p className="text-center text-dark-gray">Школа Лотос</p>
        <Input label="Почта" type="email" defaultValue="anna@example.test" />
        <Input label="Пароль" type="password" autoComplete="current-password" />
        <p role="alert" className="rounded-lg bg-status-error p-3 text-red">
          Не удалось проверить сессию. Попробуйте ещё раз.
        </p>
        <Button>Вход</Button>
      </div>
    </Container>
  </div>
);
