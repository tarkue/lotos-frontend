import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useContext, useEffect, useRef, useState } from "react";
import { NoticeContext } from "./notice-context";
import { noticeKeys } from "@/src/entity/notice";
import { getApiErrorMessage } from "@/src/shared/api";
import { NoticeCheckbox } from "./notice-checkbox";
import { Button } from "@/src/shared/ui/button";
import { NoticeRow } from "./notice-row";

export function Inbox({ userId }: { userId: number }) {
  const notices = useContext(NoticeContext);
  const client = useQueryClient();
  const keys = noticeKeys(userId);
  const list = useRef<HTMLUListElement>(null);
  const filter = useRef<HTMLInputElement>(null);
  const focus = useRef<{
    anchor: Element | null;
    target: number | "more" | undefined;
  } | null>(null);
  const [only, setOnly] = useState(false);
  const query = useInfiniteQuery({
    queryKey: [...keys.inbox, only],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) => notices.list(only, pageParam, signal),
    getNextPageParam: (page) => page.next_before_id,
    retry: false,
    refetchInterval: 60000,
    gcTime: 0,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const unread = query.data?.pages.at(-1)?.unread;
  useEffect(() => {
    const intent = focus.current;
    if (!intent || query.isFetching) return;
    focus.current = null;
    if (
      query.isError ||
      (document.activeElement !== intent.anchor &&
        document.activeElement !== document.body)
    )
      return;
    const target =
      intent.target === "more"
        ? query.data?.pages.at(-1)?.items[0]?.id
        : intent.target;
    (
      list.current?.querySelector<HTMLElement>(
        `[data-notice-id="${target}"]`,
      ) ?? filter.current
    )?.focus();
  }, [query.data, query.isFetching, query.isError]);
  const read = useMutation({
    mutationFn: notices.read,
    onMutate: () => document.activeElement,
    onSuccess: async (_, id, anchor) => {
      const index = items.findIndex((item) => item.id === id);
      const next =
        only && id !== undefined
          ? (items[index + 1] ?? items[index - 1])?.id
          : id;
      focus.current = { anchor, target: next };
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.count }),
        client.invalidateQueries({ queryKey: keys.inbox }),
      ]);
    },
  });
  const busy = query.isFetching || read.isPending;
  async function more() {
    if (busy) return;
    focus.current = { anchor: document.activeElement, target: "more" };
    await query.fetchNextPage();
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
        <div className="flex min-h-11 items-center">
          <NoticeCheckbox
            field="Только непрочитанные"
            ref={filter}
            checked={only}
            aria-disabled={read.isPending}
            onChange={() => {
              if (!read.isPending) {
                read.reset();
                setOnly(!only);
              }
            }}
          />
        </div>
        {!!unread && (
          <Button
            variant="secondary"
            aria-disabled={busy}
            onClick={() => {
              if (!busy) read.mutate(undefined);
            }}
          >
            Прочитать все
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {read.isPending
          ? "Отмечаем прочитанным"
          : query.isFetchingNextPage
            ? "Загрузка"
            : "Показано: " + items.length}
      </p>
      {query.isPending && <p>Загрузка уведомлений…</p>}
      {read.error && (
        <p role="alert" className="mb-3 text-danger">
          {getApiErrorMessage(read.error)}
        </p>
      )}
      {query.isSuccess && !items.length && (
        <p className="rounded-2xl bg-white p-6">
          {only ? "Непрочитанных нет" : "Уведомлений пока нет"}
        </p>
      )}
      <ul
        ref={list}
        className="divide-y divide-base-border rounded-2xl bg-white"
      >
        {items.map((item) => (
          <NoticeRow
            key={item.id}
            item={item}
            busy={busy}
            onRead={() => {
              if (!busy) read.mutate(item.id);
            }}
          />
        ))}
      </ul>
      {query.isError && (
        <p role="alert" className="my-3 text-danger">
          {getApiErrorMessage(query.error)}
        </p>
      )}
      {(query.hasNextPage || query.isError) && (
        <Button
          className="mx-auto mt-4"
          variant="secondary"
          aria-disabled={busy}
          onClick={() => {
            if (query.isError && !query.isFetchNextPageError) {
              if (!busy) {
                filter.current?.focus();
                void query.refetch();
              }
            } else void more();
          }}
        >
          {query.isError ? "Повторить" : "Показать ещё"}
        </Button>
      )}
    </>
  );
}
