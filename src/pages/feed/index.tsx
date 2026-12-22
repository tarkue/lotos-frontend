"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { Container } from "@/src/shared/ui/container";
import { Input } from "@/src/shared/ui/input";
import Pagination from "@/src/shared/ui/pagination";
import { postsClient, type FeedSource, type Post, type Filters } from "./api";
import { PostCard } from "./card";
import { type Action, canManagePost, matchesAudience } from "./model";
import { Editor } from "./editor";
import { CoursePicker } from "./course-picker";

export { PostCard, matchesAudience };
export type { Post, FeedSource } from "./api";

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
  const key = user.id + "-" + role;
  return <Feed key={key} historyKey={key} userId={user.id} role={role} />;
}
const choices = [
  [undefined, "Все"],
  ["global", "Общие"],
  ["course", "По курсам"],
] as const;
const wrap = "!h-auto min-h-11 !whitespace-normal !overflow-visible !px-2";
export function Feed({
  userId,
  role,
  source = postsClient,
  historyKey,
}: {
  userId: number;
  role: RoleType;
  source?: FeedSource;
  historyKey?: string;
}) {
  // Store applied filters on this history entry, scoped to the signed-in role.
  const [filters, setFilters] = useState<Filters>(() => {
    const saved = typeof window !== "undefined" && window.history.state?.feed;
    return historyKey && saved?.key === historyKey
      ? saved.filters
      : { page: 1 };
  });
  const [search, setSearch] = useState(filters.q ?? "");
  useEffect(() => {
    if (!historyKey) return;
    window.history.replaceState(
      { ...window.history.state, feed: { key: historyKey, filters } },
      "",
    );
  }, [filters, historyKey]);
  const [action, setAction] = useState<Action>();
  const [notice, setNotice] = useState("");
  const allButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const admin = role === RoleType.ADMIN;
  const teacher = role === RoleType.TEACHER;
  const courses = useQuery({
    queryKey: ["feed-courses", userId, role],
    queryFn: ({ signal }) => source.courses(role, signal),
    retry: false,
  });
  const items = courses.data ?? [];
  const feed = useQuery({
    queryKey: ["posts", userId, role, filters],
    queryFn: ({ signal }) => source.list(filters, signal),
    retry: false,
  });
  // A refresh can remove the selected course or the last page.
  if (
    courses.isSuccess &&
    filters.course_id &&
    !items.some((course) => course.id === filters.course_id)
  ) {
    setFilters({ ...filters, course_id: undefined, page: 1 });
  } else if (feed.data && filters.page > Math.max(1, feed.data.total_pages)) {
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
    allButton.current?.focus();
  }
  function openEditor(next: Action, button: HTMLButtonElement) {
    opener.current = button;
    setAction(next);
  }
  function closeEditor() {
    setAction(undefined);
    const target = opener.current;
    (target?.isConnected ? target : heading.current)?.focus();
  }
  function saved(created?: Post) {
    const outsideScope = created && !matchesAudience(created, filters);
    if (created) {
      setSearch("");
      setFilters(
        outsideScope ? { page: 1 } : { ...filters, page: 1, q: undefined },
      );
    }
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
      refetchType:
        created && (outsideScope || filters.q || filters.page !== 1)
          ? "none"
          : "active",
    });
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <Container
      component="main"
      className="min-w-0 flex-col gap-3 pt-4 pb-12 md:gap-5 md:pt-9"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1
          tabIndex={-1}
          ref={heading}
          className="text-2xl/8 font-semibold sm:text-3xl/9"
        >
          Объявления
        </h1>
        {(admin || (teacher && items.length > 0)) && (
          <Button
            className="min-h-11"
            onClick={(event) =>
              openEditor({ mode: "create" }, event.currentTarget)
            }
          >
            Создать
          </Button>
        )}
      </div>
      <div className="grid items-start gap-3 md:grid-cols-[333px_minmax(0,1fr)] md:gap-5">
        <section
          aria-label="Фильтры"
          className="grid min-w-0 gap-2 rounded-2xl bg-white p-3 md:gap-3 md:p-4"
        >
          <div
            role="group"
            aria-label="Аудитория"
            className="flex flex-wrap gap-1"
          >
            {choices.map(([audience, label]) => (
              <Button
                key={label}
                ref={audience === undefined ? allButton : undefined}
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
            className="grid min-w-0 gap-3"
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="secondary" type="submit">
                Найти
              </Button>
              {filtered && (
                <Button
                  type="button"
                  variant="muted"
                  aria-label="Сбросить фильтры"
                  onClick={reset}
                >
                  Сбросить
                </Button>
              )}
            </div>
          </form>
        </section>
        <div className="grid min-w-0 gap-4 [&>*]:min-w-0 [overflow-wrap:anywhere]">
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
              {getApiErrorMessage(
                feed.error,
                "Не удалось загрузить объявления",
              )}
              <Button variant="secondary" onClick={() => feed.refetch()}>
                Повторить
              </Button>
            </div>
          ) : (
            feed.data?.posts.map((post) => {
              const course = items.find((c) => c.id === post.course_id);
              const canManage = canManagePost(role, post, items);
              return (
                <PostCard
                  key={post.id}
                  post={post}
                  course={course?.title}
                  onAction={canManage ? openEditor : undefined}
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
        </div>
      </div>
      {action && (
        <Editor
          source={source}
          action={action}
          courses={items}
          role={role}
          initialTarget={
            filters.course_id?.toString() ??
            (admin && filters.audience !== "course" ? "global" : "")
          }
          onClose={closeEditor}
          onSuccess={saved}
        />
      )}
    </Container>
  );
}
