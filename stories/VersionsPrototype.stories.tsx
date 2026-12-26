import { useState } from "react";
import { Header } from "@/src/widgets/header";
import { SidebarProvider, SidebarPortal } from "@/src/shared/ui/sidebar";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { CourseNavigation } from "@/src/widgets/course/teacher-actions";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { Button } from "@/src/shared/ui/button";
import { Bell, History, Plus } from "lucide-react";
import { Footer } from "@/src/widgets/footer";

export default {
  id: "versions-prototype",
  title: "Паттерны/Прототип версий",
  parameters: { layout: "fullscreen" },
};
const panel = "min-w-0 space-y-4 rounded-2xl bg-base p-4 sm:p-6";
function Prototype({
  create = false,
  conflict = false,
}: {
  create?: boolean;
  conflict?: boolean;
}) {
  const [title, setTitle] = useState("Архитектура античности");
  const [copy, setCopy] = useState<string>();
  const unresolved = conflict && copy === undefined;
  const path = "/catalog/versions/" + (create ? "new" : "818");
  return (
    <div className="min-h-screen bg-base-gray text-black">
      <Header>
        <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
          <HeaderNavigation role={3} pathname={path} />
          <Bell className="m-2.5" />
          <ProfileRedirect path={path} />
        </div>
      </Header>
      <div className="pt-(--header-height)">
        <SidebarProvider>
          {!create && (
            <SidebarPortal>
              <Typography.Subtitle className="hidden px-3 md:block">
                История архитектуры
              </Typography.Subtitle>
              <CourseNavigation courseId={818} pathname={path} />
            </SidebarPortal>
          )}
          <Container
            component="main"
            className={
              "min-h-[calc(100dvh-var(--footer-height-and-padding))] flex-col gap-5 pt-6 pb-10 sm:pt-9 " +
              (create ? "px-5 md:px-5" : "")
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Typography.Heading id="draft" className="scroll-mt-24">
                {create ? "Новый черновик" : "Версии курса"}
              </Typography.Heading>
              {!create && (
                <a
                  href="#history"
                  className="flex min-h-11 items-center gap-2 text-primary-hover font-semibold min-[1200px]:hidden"
                >
                  <History size={18} />
                  История публикаций
                </a>
              )}
            </div>
            {create ? (
              <div className={panel + " max-w-2xl"}>
                <p className="text-dark-gray">
                  До публикации курс скрыт от учеников.
                </p>
                <Input label="Название курса" defaultValue="Теория графов" />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button>Создать черновик</Button>
                  <Button variant="secondary">Отмена</Button>
                </div>
              </div>
            ) : (
              <>
                {copy !== undefined && (
                  <section className={panel}>
                    <Typography.Subtitle>
                      Ваши правки до замены
                    </Typography.Subtitle>
                    <p>Название курса</p>
                    <p>{copy}</p>
                    <p>Копия доступна до ухода со страницы.</p>
                  </section>
                )}
                {unresolved && (
                  <section id="conflict" className={panel + " scroll-mt-24"}>
                    <Typography.Subtitle>
                      Ревизия изменилась
                    </Typography.Subtitle>
                    <p>
                      Серверная версия заменит ввод в редакторе. Ваши правки
                      останутся для сравнения до ухода со страницы.
                    </p>
                    <strong>Название курса</strong>
                    <div className="grid gap-3 sm-2:grid-cols-2">
                      <div className="rounded-xl bg-base-raised p-3">
                        <strong>Мои правки · ревизия 4</strong>
                        <p>{title}</p>
                      </div>
                      <div className="rounded-xl bg-primary-subtitle p-3">
                        <strong>На сервере · ревизия 5</strong>
                        <p>История архитектуры</p>
                      </div>
                    </div>
                    <Button
                      onClick={() => {
                        setCopy(title);
                        setTitle("История архитектуры");
                      }}
                      variant="secondary"
                      className="!h-auto min-h-11 !whitespace-normal py-2"
                    >
                      Заменить ввод ревизией 5
                    </Button>
                  </section>
                )}
                <div className="grid items-start gap-4 min-[1200px]:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="grid min-w-0 gap-4 min-[1200px]:row-span-2">
                    {!unresolved && (
                      <section className={panel + " min-[1200px]:hidden"}>
                        <p className="text-dark-gray">
                          {copy === undefined
                            ? "Есть несохранённые изменения."
                            : "Загружена ревизия 5."}
                        </p>
                        <Button
                          disabled={
                            copy === title || title === "История архитектуры"
                          }
                          className="w-full sm:w-auto"
                        >
                          Сохранить черновик
                        </Button>
                      </section>
                    )}
                    <section className={panel}>
                      <Typography.Subtitle>
                        Черновик · ревизия {copy === undefined ? 4 : 5}
                      </Typography.Subtitle>
                      <Input
                        label="Название курса"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                      <TextArea
                        label="Описание"
                        defaultValue="От античности до модернизма"
                      />
                    </section>
                    <section className={panel}>
                      <Input label="Модуль 2" defaultValue="Античность" />
                      <Input
                        label="Материал 2.3"
                        defaultValue="Греческий храм"
                      />
                      <TextArea
                        rows={4}
                        label="Текст материала"
                        defaultValue="Дорический, ионический и коринфский ордера отличаются формой колонн и капителей."
                      />
                      <p className="text-sm text-dark-gray">
                        {unresolved
                          ? "Для генерации теста разрешите конфликт ревизий."
                          : title === "История архитектуры"
                            ? "ИИ создаст черновик теста из 5 вопросов."
                            : "Для генерации теста сначала сохраните черновик."}
                      </p>
                      {(unresolved || title !== "История архитектуры") && (
                        <a
                          className="flex min-h-11 items-center text-primary-hover font-semibold min-[1200px]:hidden"
                          href={unresolved ? "#conflict" : "#draft"}
                        >
                          {unresolved ? "К сравнению" : "К сохранению"}
                        </a>
                      )}
                      <Button
                        disabled={unresolved || title !== "История архитектуры"}
                        variant="secondary"
                        className="w-full sm:w-auto"
                      >
                        Сгенерировать тест
                      </Button>
                      <Button variant="muted" className="w-full sm:w-auto">
                        <Plus size={18} />
                        Добавить материал
                      </Button>
                    </section>
                    <Button variant="secondary">
                      <Plus size={18} />
                      Добавить модуль
                    </Button>
                  </div>
                  <div className="grid min-w-0 gap-4">
                    <section className={panel}>
                      <p className="hidden text-dark-gray min-[1200px]:block">
                        {unresolved
                          ? "Сначала разрешите конфликт ревизий."
                          : title === "История архитектуры"
                            ? "Загружена ревизия 5."
                            : "Есть несохранённые изменения."}
                      </p>
                      <Button
                        disabled={unresolved || title === "История архитектуры"}
                        className="hidden w-full min-[1200px]:flex"
                      >
                        Сохранить черновик
                      </Button>
                      <Button
                        variant="secondary"
                        className="w-full"
                        disabled={unresolved || title !== "История архитектуры"}
                      >
                        Опубликовать
                      </Button>
                    </section>
                    <section id="history" className={panel + " scroll-mt-24"}>
                      <Typography.Subtitle>
                        История публикаций
                      </Typography.Subtitle>
                      {[2, 1].map((n) => (
                        <article
                          className="space-y-2 border-t border-base-border pt-4"
                          key={n}
                        >
                          <strong>Версия {n}</strong>
                          <p className="text-sm text-dark-gray">
                            {n === 2 ? "17" : "10"} декабря 2026, 15:00
                          </p>
                          <p>
                            {n === 2
                              ? "Добавлен раздел об античности"
                              : "Первая публикация"}
                          </p>
                          <Button variant="secondary" className="w-full">
                            Сравнить версию {n}
                          </Button>
                        </article>
                      ))}
                      <a
                        href="#draft"
                        className="flex min-h-11 items-center font-semibold text-primary-hover min-[1200px]:hidden"
                      >
                        К черновику
                      </a>
                    </section>
                  </div>
                </div>
              </>
            )}
          </Container>
          <Footer />
        </SidebarProvider>
      </div>
    </div>
  );
}
export const Workspace = () => <Prototype />;
export const NewDraft = () => <Prototype create />;
export const Conflict = () => <Prototype conflict />;
