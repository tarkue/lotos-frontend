"use client";

import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import Link from "next/link";
import { PostCard } from "@/src/pages/feed";
import { getPost } from "@/src/entity/post";
import { getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { Button } from "@/src/shared/ui/button";

const linkStyle =
  "inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4";

export function Detail({ id }: { id?: number }) {
  const { user, role, isLoading } = useAuth();
  const query = useQuery({
    queryKey: ["post", user?.id, role, id],
    queryFn: ({ signal }) => getPost(id!, signal),
    enabled: !!id && !!user && !!role && !isLoading,
    retry: false,
    gcTime: 0,
  });
  const status = isAxiosError(query.error)
    ? query.error.response?.status
    : undefined;

  if (isLoading || query.isFetching)
    return <p role="status">Загрузка объявления…</p>;
  if (!user || !role || status === 401)
    return (
      <Link className={linkStyle} href="/login">
        Войдите, чтобы прочитать объявление
      </Link>
    );

  const unavailable =
    !id || status === 403 || status === 404 || status === 410 || status === 422;
  return (
    <>
      {unavailable ? (
        <p role="alert">
          Объявление недоступно. Возможно, его удалили или у вас нет доступа.
        </p>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert">{getApiErrorMessage(query.error)}</p>
          <Button onClick={() => void query.refetch()}>Повторить</Button>
        </div>
      ) : (
        query.data && <PostCard post={query.data} />
      )}
      <div className="flex flex-wrap gap-x-6">
        {query.isSuccess && query.data.course_id && (
          <Link
            className={linkStyle}
            href={"/catalog/courses/" + query.data.course_id}
          >
            Перейти в курс
          </Link>
        )}
        <Link className={linkStyle} href="/notifications">
          К уведомлениям
        </Link>
      </div>
    </>
  );
}
