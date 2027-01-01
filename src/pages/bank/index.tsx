"use client";
import { useSectionVersion } from "@/src/entity/course-version";
import { filterSchema } from "./schema";
import {
  CourseSection,
  TeacherCourseSidebar,
  useCourseReturnHref,
} from "@/src/widgets/course";
import { useState, useRef, useLayoutEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { SectionTabs } from "@/src/shared/ui/section-tabs";
import { Button } from "@/src/shared/ui/button";
import {
  BankContext,
  Pending,
  levels,
  useRead,
  useBankSelection,
  useBankFilter,
  type Item,
} from "./model";
import { Container } from "@/src/shared/ui/container";
import { Input } from "@/src/shared/ui/input";
import { SelectField } from "@/src/shared/ui/select/field";
import { difficulties, Question } from "./question";
export { BankForm } from "./form";
export { DraftFields } from "./draft-fields";
export { Editor, Question } from "./question";
import { BankForm, type BankResult, type Mode } from "./form";
import { Analytics } from "./analytics";

const sections = { questions: "Вопросы", analytics: "Аналитика" };

function Workspace({ course }: { course: number }) {
  const version = useSectionVersion(course);
  const archive = !!version && !version.draft;
  // Mount the report on first use and keep both tabs alive for comparison.
  const [tab, setTab] = useState<keyof typeof sections>();
  const active = tab ?? "questions";
  const analytics = active === "analytics";
  const [filter, setFilter] = useBankFilter();
  const [inputs, setInputs] = useState(filter);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [recent, setRecent] = useState<Item[]>([]);
  const review = recent.length > 0;
  const [only, setOnly] = useState(false);
  const [mode, setMode] = useState<Mode>();
  const [edit, setEdit] = useState<Item>();
  const [notice, setNotice] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (notice) {
      feedback.current?.focus();
      feedback.current?.scrollIntoView({ block: "start" });
    }
  }, [notice]);
  function open(next: Mode) {
    setNotice("");
    setMode(next);
  }
  const params = new URLSearchParams({ offset: String(offset), limit: "21" });
  if (filter.category) params.set("category", filter.category);
  if (filter.difficulty) params.set("difficulty", filter.difficulty);
  const list = useRead<Item[]>("question-bank?" + params);
  const { selected, setSelected } = useBankSelection(list.isSuccess);
  const courseInfo = useRead<{
    title: string;
    modules: { id: number; title: string }[];
  }>(`/teacher/courses/${course}`, list.isSuccess || analytics);
  if (offset && list.isSuccess && !list.data.length) setOffset(offset - 20);
  const rows = only
    ? selected
    : review
      ? recent
      : (list.data?.slice(0, 20) ?? []);
  const hidden = selected.filter(
    (q) => !rows.some((r) => r.id === q.id),
  ).length;
  const top = useRef<HTMLElement>(null);
  function moveToList() {
    top.current?.focus();
    top.current?.scrollIntoView({ block: "start" });
  }
  function close(result?: BankResult) {
    setMode(undefined);
    setEdit(undefined);
    if (!result) return;
    setNotice(result.message);
    if (result.kind === "build") {
      setOnly(true);
      return;
    }
    if (result.kind === "create") {
      setRecent(result.items);
      setOnly(false);
    } else {
      const { id, replacement } = result;
      const update = (items: Item[]) =>
        replacement
          ? items.map((q) => (q.id === id ? replacement : q))
          : items.filter((q) => q.id !== id);
      setSelected(update);
      setRecent(update);
    }
    void list.refetch();
  }
  return (
    <>
      <TeacherCourseSidebar courseId={course} title={courseInfo.data?.title} />
      {version && (
        <p>
          Банк вопросов общий для всех версий.{" "}
          {archive && "Для генерации и сборки теста выберите черновик."}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto scroll-mt-24 text-2xl font-semibold tracking-tight max-md:[aside+div_&]:sr-only">
          Банк вопросов
        </h1>
        {!analytics && (
          <>
            <Button
              size="none"
              className="h-10 rounded-lg px-2 sm:px-3"
              variant="secondary"
              disabled={archive}
              onClick={() => open("generate")}
            >
              Создать с ИИ
            </Button>
            <Button
              size="none"
              className="h-10 rounded-lg px-2 sm:px-3"
              variant={selected.length ? "secondary" : "primary"}
              onClick={() => open("create")}
            >
              Новый вопрос
            </Button>
          </>
        )}
      </div>
      <SectionTabs
        label="Разделы банка вопросов"
        sections={sections}
        active={active}
        onSelect={(next) => {
          if (next !== active) setTab(next);
        }}
      />
      {tab !== undefined && (
        <div className={analytics ? "contents" : "hidden"}>
          <Analytics query={courseInfo} />
        </div>
      )}
      <div className={analytics ? "hidden" : "contents"}>
        {only && selected.length > 0 && (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => {
              setSelected([]);
              setOnly(false);
              setRecent([]);
              setNotice("");
              moveToList();
            }}
          >
            Очистить выбор
          </Button>
        )}
        {review && !only && (
          <Button
            className="self-start"
            variant="secondary"
            onClick={() => {
              setRecent([]);
              setNotice("");
              moveToList();
            }}
          >
            Вернуться в банк
          </Button>
        )}
        {!only && !review && (
          <Button
            className="w-full sm-2:hidden"
            variant="secondary"
            aria-expanded={filtersOpen}
            aria-controls="bank-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            {filtersOpen
              ? "Скрыть фильтры"
              : "Фильтры" +
                (filter.category || filter.difficulty ? " · активны" : "")}
          </Button>
        )}
        {!only && !review && (
          <form
            id="bank-filters"
            className={
              (filtersOpen ? "grid" : "hidden") +
              " items-end gap-2 sm-2:grid sm-2:grid-cols-[1fr_1fr_auto]"
            }
            onSubmit={(e) => {
              e.preventDefault();
              setNotice("");
              setOffset(0);
              const result = filterSchema.safeParse(inputs);
              if (result.success) setFilter(result.data);
            }}
          >
            <Input
              label="Категория"
              list="bank-categories"
              value={inputs.category}
              onChange={(e) =>
                setInputs({ ...inputs, category: e.target.value })
              }
              name="category"
              maxLength={100}
              placeholder="Точное название"
            />
            <datalist id="bank-categories">
              {Array.from(new Set(list.data?.map((item) => item.category))).map(
                (category) => (
                  <option key={category} value={category} />
                ),
              )}
            </datalist>
            <SelectField
              label="Сложность"
              hideLabel
              name="difficulty"
              value={inputs.difficulty}
              options={[
                { value: "", label: "Любая сложность" },
                ...difficulties,
              ]}
              onChange={(difficulty) => setInputs({ ...inputs, difficulty })}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary">Применить</Button>
              {(filter.category || filter.difficulty) && (
                <Button
                  type="button"
                  variant="muted"
                  onClick={(event) => {
                    event.currentTarget.form?.querySelector("input")?.focus();
                    setOffset(0);
                    setInputs({ category: "", difficulty: "" });
                    setFilter({ category: "", difficulty: "" });
                  }}
                >
                  Сбросить
                </Button>
              )}
            </div>
          </form>
        )}
        {!review && !only && (filter.category || filter.difficulty) && (
          <p className="text-dark-gray [overflow-wrap:anywhere]">
            Фильтры ·{" "}
            {[filter.category, levels[filter.difficulty as keyof typeof levels]]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {notice && (
          <p
            role="status"
            ref={feedback}
            tabIndex={-1}
            className="scroll-my-24 rounded-lg bg-primary-subtitle p-3"
          >
            {notice}
          </p>
        )}
        <section
          ref={top}
          tabIndex={-1}
          aria-label="Список вопросов"
          className="min-w-0 scroll-mt-24 divide-y divide-base-border rounded-2xl"
        >
          {!only && !review && (!list.data || list.isError) ? (
            <Pending query={list} />
          ) : rows.length ? (
            rows.map((item) => {
              const checked = selected.some((q) => q.id === item.id);
              return (
                <Question
                  key={item.id}
                  item={item}
                  checked={checked}
                  disabled={!checked && selected.length >= 500}
                  toggle={() =>
                    setSelected((current) => {
                      if (current.some((q) => q.id === item.id))
                        return current.filter((q) => q.id !== item.id);
                      return current.length < 500
                        ? [...current, item]
                        : current;
                    })
                  }
                  edit={() => {
                    setEdit(item);
                    open("edit");
                  }}
                />
              );
            })
          ) : (
            <p role="status">
              {only
                ? "Выбор пуст."
                : filter.category || filter.difficulty
                  ? "По этим фильтрам вопросов нет."
                  : "Вопросов пока нет."}
            </p>
          )}
        </section>
        {!only && !review && (offset > 0 || list.data?.length === 21) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto">Страница {offset / 20 + 1}</span>
            {offset > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  setOffset(offset - 20);
                  moveToList();
                }}
              >
                Назад
              </Button>
            )}
            {list.data?.length === 21 && (
              <Button
                variant="secondary"
                onClick={() => {
                  setOffset(offset + 20);
                  moveToList();
                }}
              >
                Далее
              </Button>
            )}
          </div>
        )}
        {(only || selected.length > 0) && (
          <div className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-1 rounded-2xl border border-base-border bg-white p-2 shadow-md">
            <Button
              size="none"
              className="h-10 rounded-lg px-2"
              variant="secondary"
              aria-label={
                only
                  ? undefined
                  : `Выбрано · ${selected.length}. Показать выбор`
              }
              onClick={() => {
                setNotice("");
                if (only) setRecent([]);
                setOnly(!only);
                moveToList();
              }}
            >
              {only ? "Все вопросы" : "Выбрано · " + selected.length}
            </Button>
            <span
              role="status"
              className={
                hidden || selected.length === 500
                  ? "order-last w-full text-center sm:order-none sm:w-auto"
                  : "sr-only"
              }
            >
              <span className="sr-only">Выбрано · {selected.length}. </span>
              {hidden > 0 && "скрыто " + hidden}
              {selected.length === 500 &&
                (hidden ? " · достигнут лимит" : "Достигнут лимит")}
            </span>
            <Button
              size="none"
              className="h-10 rounded-lg px-2"
              disabled={archive || !selected.length}
              onClick={() => open("build")}
            >
              Собрать тест
            </Button>
          </div>
        )}
        {mode && (
          <BankForm mode={mode} item={edit} selected={selected} close={close} />
        )}
      </div>
    </>
  );
}
function AuthorizedBank({ course, user }: { course: number; user: number }) {
  const client = useQueryClient();
  const [denied, setDenied] = useState(0);
  function deny(status: number) {
    client.removeQueries({ queryKey: ["bank-selection", user, course] });
    setDenied(status);
  }
  if (denied === 401) return <Link href="/login">Войти в аккаунт</Link>;
  if (denied) return <Denied course={course} />;
  return (
    <BankContext.Provider value={{ user, course, deny }}>
      <CourseSection course={course}>
        <Workspace course={course} />
      </CourseSection>
    </BankContext.Provider>
  );
}
function Denied({ course }: { course: number }) {
  const href = useCourseReturnHref(course);
  return (
    <>
      <h1 role="alert">Нет доступа к банку вопросов</h1>
      <Link
        href={href}
        prefetch={false}
        className="flex min-h-11 items-center self-start text-primary hover:underline"
      >
        ← К курсу
      </Link>
    </>
  );
}
export default function Bank({ course }: { course: number }) {
  const { user, role, isLoading } = useAuth();

  return (
    <Container
      component="main"
      className="min-h-[70dvh] min-w-0 flex-col gap-3 py-3 text-black md:py-4"
    >
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user ? (
        <Link href="/login">Войти в аккаунт</Link>
      ) : !(role === RoleType.TEACHER || role === RoleType.ADMIN) ? (
        <Denied course={course} />
      ) : (
        <AuthorizedBank
          key={`${user.id}:${role}:${course}`}
          user={user.id}
          course={course}
        />
      )}
    </Container>
  );
}
