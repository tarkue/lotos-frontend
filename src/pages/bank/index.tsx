"use client";
import { TeacherCourseSidebar } from "@/src/widgets/course";
import { useState, useRef, useLayoutEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import {
  BankContext,
  Levels,
  Pending,
  field,
  useRead,
  type Item,
} from "./model";
import { Question } from "./question";
export { Editor, Question } from "./question";
import { BankForm, type Mode } from "./form";
import { Analytics } from "./analytics";
function Workspace({ course }: { course: number }) {
  const [analytics, setAnalytics] = useState(false);
  const [filter, setFilter] = useState({ category: "", difficulty: "" });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Item[]>([]);
  const [only, setOnly] = useState(false);
  const [mode, setMode] = useState<Mode>();
  const [edit, setEdit] = useState<Item>();
  const [notice, setNotice] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (notice) feedback.current?.focus();
  }, [notice]);
  function open(next: Mode) {
    setNotice("");
    setMode(next);
  }
  const params = new URLSearchParams({ offset: String(offset), limit: "21" });
  if (filter.category) params.set("category", filter.category);
  if (filter.difficulty) params.set("difficulty", filter.difficulty);
  const list = useRead<Item[]>("question-bank?" + params);
  const rows = only ? selected : (list.data?.slice(0, 20) ?? []);
  const hidden = selected.filter(
    (q) => !rows.some((r) => r.id === q.id),
  ).length;
  function close(message?: string, id?: number, updated?: Item) {
    setMode(undefined);
    setEdit(undefined);
    if (!message) return;
    setNotice(message);
    if (mode === "build") {
      setSelected([]);
      setOnly(false);
      return;
    }
    if (id)
      setSelected(
        updated
          ? selected.map((q) => (q.id === id ? updated : q))
          : selected.filter((q) => q.id !== id),
      );
    if (
      id &&
      !updated &&
      offset &&
      list.data?.length === 1 &&
      list.data[0].id === id
    )
      setOffset(offset - 20);
    else void list.refetch();
  }
  return (
    <>
      <TeacherCourseSidebar courseId={course} ready={list.isSuccess} />
      <h1 className="text-3xl font-semibold tracking-tight">Банк вопросов</h1>
      <div className="flex flex-wrap gap-2">
        {["Вопросы", "Аналитика"].map((s, i) => (
          <Button
            key={s}
            aria-pressed={analytics === !!i}
            className={
              analytics === !!i
                ? "bg-primary-subtitle text-primary-pressed ring-1 ring-primary"
                : ""
            }
            variant={analytics === !!i ? "muted" : "secondary"}
            onClick={() => setAnalytics(!!i)}
          >
            {s}
          </Button>
        ))}
      </div>
      {analytics ? (
        <Analytics />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button className="px-3" onClick={() => open("create")}>
              Новый вопрос
            </Button>
            <Button
              className="px-3"
              variant="secondary"
              onClick={() => open("generate")}
            >
              Создать с ИИ
            </Button>
          </div>
          {!only && (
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
          {!only && (
            <form
              id="bank-filters"
              key={JSON.stringify(filter)}
              className={
                (filtersOpen ? "grid" : "hidden") +
                " items-end gap-2 sm-2:grid sm-2:grid-cols-[1fr_1fr_auto]"
              }
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setOffset(0);
                setFilter({
                  category: String(f.get("category")).trim(),
                  difficulty: String(f.get("difficulty")),
                });
              }}
            >
              <label>
                Категория
                <input
                  defaultValue={filter.category}
                  className={field}
                  name="category"
                  maxLength={100}
                  placeholder="Точное название"
                />
              </label>
              <label>
                Сложность
                <select
                  className={field}
                  defaultValue={filter.difficulty}
                  name="difficulty"
                >
                  <option value="">Любая</option>
                  <Levels />
                </select>
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary">Применить</Button>
                {(filter.category || filter.difficulty) && (
                  <Button
                    type="button"
                    variant="muted"
                    onClick={() => {
                      setOffset(0);
                      setFilter({ category: "", difficulty: "" });
                    }}
                  >
                    Сбросить
                  </Button>
                )}
              </div>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-base-raised p-3">
            <span role="status" className="mr-auto">
              Выбрано · {selected.length}
              {hidden > 0 && " · скрыто " + hidden}
              {selected.length === 500 && " · достигнут лимит"}
            </span>
            {(only || selected.length > 0) && (
              <Button variant="secondary" onClick={() => setOnly(!only)}>
                {only ? "Все вопросы" : "Показать выбор"}
              </Button>
            )}
            <Button disabled={!selected.length} onClick={() => open("build")}>
              Собрать тест
            </Button>
          </div>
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
          {!only && (!list.data || list.isError) ? (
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
                    setSelected(
                      checked
                        ? selected.filter((q) => q.id !== item.id)
                        : [...selected, item],
                    )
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
          {!only && (
            <div className="flex flex-wrap gap-2">
              {offset > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => setOffset(offset - 20)}
                >
                  Назад
                </Button>
              )}
              {list.data?.length === 21 && (
                <Button
                  variant="secondary"
                  onClick={() => setOffset(offset + 20)}
                >
                  Далее
                </Button>
              )}
            </div>
          )}
          {mode && (
            <BankForm
              mode={mode}
              item={edit}
              selected={selected}
              close={close}
            />
          )}
        </>
      )}
    </>
  );
}
function AuthorizedBank({ course, user }: { course: number; user: number }) {
  const [denied, deny] = useState(0);
  if (denied === 401) return <Link href="/login">Войти в аккаунт</Link>;
  if (denied) return <h1 role="alert">Нет доступа к банку вопросов</h1>;
  return (
    <BankContext.Provider value={{ user, course, deny }}>
      <Workspace course={course} />
    </BankContext.Provider>
  );
}
export default function Bank({ course }: { course: number }) {
  const { user, role, isLoading } = useAuth();

  return (
    <main className="mx-auto min-h-[70dvh] w-full max-w-3xl space-y-4 px-3 py-6 text-black sm:px-6">
      <Link
        href={"/catalog/courses/" + course}
        prefetch={false}
        className="text-primary hover:underline"
      >
        ← К курсу №{course}
      </Link>
      {isLoading ? (
        <p role="status">Проверяем доступ…</p>
      ) : !user ? (
        <Link href="/login">Войти в аккаунт</Link>
      ) : !(role === RoleType.TEACHER || role === RoleType.ADMIN) ? (
        <h1 role="alert">Нет доступа к банку вопросов</h1>
      ) : (
        <AuthorizedBank
          key={`${user.id}:${role}:${course}`}
          user={user.id}
          course={course}
        />
      )}
    </main>
  );
}
