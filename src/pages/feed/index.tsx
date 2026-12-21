"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import Pagination from "@/src/shared/ui/pagination";
import { postsClient, type Filters } from "./api";
import { PostCard, type Action } from "./card";
import { Editor } from "./editor";
import { CoursePicker } from "./course-picker";

export { PostCard } from "./card";

export function FeedPage() {
  const { user, isLoading, role } = useAuth();
  if (isLoading)
    return (
      <p role="status" className="p-6">
        Загрузка…
      </p>
    );
  if (!user || !role)
    return (
      <main className="p-6">
        <Link className="text-primary" href="/login">
          Войдите, чтобы читать объявления
        </Link>
      </main>
    );
  return <Feed key={user.id + "-" + role} userId={user.id} role={role} />;
}
const choices = [
  [undefined, "Все"],
  ["global", "Общие"],
  ["course", "По курсам"],
] as const;
const wrap = "!h-auto min-h-11 !whitespace-normal !overflow-visible !px-3";
function Feed({ userId, role }: { userId: number; role: RoleType }) {
  const [filters, setFilters] = useState<Filters>({ page: 1 });
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<Action>();
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const admin = role === RoleType.ADMIN;
  const teacher = role === RoleType.TEACHER;
  const courses = useQuery({
    queryKey: ["feed-courses", userId, role],
    queryFn: ({ signal }) => postsClient.courses(role, signal),
    retry: false,
  });
  const items = courses.data ?? [];
  const feed = useQuery({
    queryKey: ["posts", userId, role, filters],
    queryFn: ({ signal }) => postsClient.list(filters, signal),
    retry: false,
  });
  // Another author may have removed the last post on this page.
  if (feed.data && filters.page > Math.max(1, feed.data.total_pages)) {
    setFilters({ ...filters, page: Math.max(1, feed.data.total_pages) });
  }
  const query = search.trim() || undefined;
  const filtered = !!(filters.audience || filters.q);
  function change(next: Filters) {
    setNotice("");
    setFilters(next);
  }
  function reset() {
    setSearch("");
    change({ page: 1 });
  }
  function saved() {
    reset();
    setNotice(
      action?.mode === "delete"
        ? "Объявление удалено"
        : action?.mode === "edit"
          ? "Изменения сохранены"
          : "Объявление опубликовано",
    );
    setAction(undefined);
    // Switching back to the first page already triggers its own request.
    void client.invalidateQueries({
      queryKey: ["posts", userId, role],
      refetchType: filtered || filters.page !== 1 ? "none" : "active",
    });
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <main className="mx-auto grid w-full max-w-[792px] min-w-0 gap-4 px-4 py-6 sm:py-10 [&>*]:min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          tabIndex={-1}
          ref={heading}
          className="text-2xl/8 font-semibold sm:text-3xl/9"
        >
          Объявления
        </h1>
        {(admin || (teacher && items.length > 0)) && (
          <Button
            className={wrap}
            onClick={() => setAction({ mode: "create" })}
          >
            Создать
          </Button>
        )}
      </div>
      <section
        aria-label="Фильтры"
        className="grid gap-3 rounded-2xl bg-white p-4 sm:p-5"
      >
        <div
          role="group"
          aria-label="Аудитория"
          className="flex flex-wrap gap-1"
        >
          {choices.map(([audience, label]) => (
            <Button
              key={label}
              className={wrap}
              variant={filters.audience === audience ? "primary" : "muted"}
              aria-pressed={filters.audience === audience}
              onClick={() => {
                if (filters.audience !== audience)
                  change({ page: 1, q: query, audience });
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        {courses.isError ? (
          <div role="alert">
            Не удалось загрузить курсы
            <Button variant="secondary" onClick={() => courses.refetch()}>
              Загрузить курсы
            </Button>
          </div>
        ) : (
          filters.audience === "course" && (
            <CoursePicker
              filter
              courses={items}
              value={String(filters.course_id ?? "")}
              onChange={(value) =>
                change({
                  ...filters,
                  page: 1,
                  q: query,
                  course_id: value ? Number(value) : undefined,
                })
              }
            />
          )
        )}
        {teacher && courses.isSuccess && !items.length && (
          <p>Для публикации нужен курс, который вы ведёте.</p>
        )}
        <form
          className="flex min-w-0 items-end gap-2"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            change({ ...filters, page: 1, q: query });
          }}
        >
          <div className="min-w-0 flex-1">
            <label
              className="mb-1 block text-sm/5 font-semibold"
              htmlFor="post-search"
            >
              Поиск по объявлениям
            </label>
            <Input
              id="post-search"
              type="search"
              value={search}
              placeholder="Заголовок или текст"
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value.trim() && filters.q)
                  change({ ...filters, page: 1, q: undefined });
              }}
            />
          </div>
          <Button variant="secondary" type="submit">
            Найти
          </Button>
        </form>
        {filtered && (
          <Button
            className="justify-self-start"
            variant="secondary"
            onClick={reset}
          >
            Сбросить фильтры
          </Button>
        )}
      </section>
      <div role="status" className="text-sm/5 text-dark-gray">
        {notice && <span className="block font-semibold">{notice}</span>}
        {feed.isPending
          ? "Загрузка объявлений…"
          : feed.isError
            ? ""
            : feed.data.total
              ? "Объявлений: " + feed.data.total
              : filtered
                ? "Ничего не найдено"
                : "Объявлений пока нет"}
      </div>
      {feed.isError ? (
        <div
          role="alert"
          className="grid justify-items-start gap-3 rounded-2xl bg-white p-5"
        >
          {getApiErrorMessage(feed.error, "Не удалось загрузить объявления")}
          <Button variant="secondary" onClick={() => feed.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        feed.data?.posts.map((post) => {
          const course = items.find((c) => c.id === post.course_id);
          const canManage =
            admin || (teacher && post.audience === "course" && !!course);
          return (
            <PostCard
              key={post.id}
              post={post}
              course={course?.title}
              onAction={canManage ? setAction : undefined}
            />
          );
        })
      )}
      <Pagination
        total={feed.data?.total_pages ?? 0}
        selected={filters.page}
        onSelect={(page) => {
          change({ ...filters, page });
          heading.current?.focus();
        }}
      />
      {action && (
        <Editor
          action={action}
          courses={items}
          admin={admin}
          initialCourse={filters.course_id}
          onClose={() => setAction(undefined)}
          onSuccess={saved}
        />
      )}
    </main>
  );
}
