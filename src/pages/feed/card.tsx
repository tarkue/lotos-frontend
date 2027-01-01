import { Button } from "@/src/shared/ui/button";
import type { Post } from "./api";
import type { Action } from "./model";
export function PostCard({
  post,
  course,
  onAction,
}: {
  post: Post;
  course?: string;
  onAction?: (action: Action, button: HTMLButtonElement) => void;
}) {
  const date = new Date(post.published_at);
  return (
    <article
      aria-labelledby={"title-" + post.id}
      className="rounded-2xl bg-white p-4 text-black [overflow-wrap:anywhere]"
    >
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between text-base/6 text-dark-gray">
        <span className="rounded-lg bg-base-raised px-2 py-1 font-semibold">
          {post.audience === "global"
            ? "Общее"
            : (course ?? "Курс №" + post.course_id)}
        </span>
        <time dateTime={post.published_at}>
          {date.toLocaleString("ru-RU", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
      </div>
      <h2
        id={"title-" + post.id}
        className="mt-2 text-lg/6 text-black font-semibold"
      >
        {post.title}
      </h2>
      <p className="mt-2 max-w-[68ch] whitespace-pre-wrap text-black leading-6">
        {post.body}
      </p>
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-base-border pt-3 text-base/6 text-dark-gray">
        <span>{post.author_name?.trim() || "Автор не указан"}</span>
        {onAction && (
          <div className="flex flex-wrap gap-1">
            <Button
              variant="muted"
              size="small"
              className="min-h-11"
              onClick={(event) =>
                onAction({ mode: "edit", post }, event.currentTarget)
              }
            >
              Изменить
            </Button>
            <Button
              variant="secondary"
              size="small"
              className="min-h-11"
              onClick={(event) =>
                onAction({ mode: "delete", post }, event.currentTarget)
              }
            >
              Удалить
            </Button>
          </div>
        )}
      </footer>
    </article>
  );
}
