"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import { Actions, Create, IdInput, Saving } from "./forms";
import { Overview } from "./overview";
import {
  readSubscription,
  failure,
  subscriptionUrl,
  type Subscription,
} from "./api";

type Target = { id: number; name?: string };
export function Organizations({ manage = false }: { manage?: boolean }) {
  const { role, user, isLoading } = useAuth();
  if (isLoading) return <p role="status">Проверяем доступ…</p>;
  if (!user || (manage && role !== RoleType.ADMIN))
    return <p role="alert">Недостаточно прав для просмотра организаций.</p>;
  return <Panel key={user.id} userId={user.id} manage={manage} />;
}
function Panel({ manage, userId }: { manage: boolean; userId: number }) {
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<Target>();
  const current = useQuery({
    queryKey: ["organization", userId],
    queryFn: () => api.getOrganization(),
    retry: false,
  });
  const selected = target ?? current.data;
  return (
    <Saving.Provider value={setBusy}>
      <fieldset
        disabled={busy}
        className="grid w-full min-w-0 gap-4 [&_button:focus]:outline-2 [&_button:focus]:outline-offset-2 [&_button:focus]:outline-primary-hover"
      >
        {manage && (
          <>
            <h1 className="text-2xl font-semibold">Организации</h1>
            <form
              className="grid gap-3 sm:grid-cols-[1fr_auto_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                const id = Number(new FormData(e.currentTarget).get("id"));
                setTarget(id === current.data?.id ? undefined : { id });
              }}
            >
              <IdInput
                key={target?.id ?? "own"}
                defaultValue={target?.id}
                label="ID организации"
              />
              <Button>Открыть</Button>
              <Button
                variant="secondary"
                type="reset"
                onClick={() => setTarget(undefined)}
              >
                Моя организация
              </Button>
            </form>
          </>
        )}
        {selected ? (
          <Details
            key={selected.id}
            target={selected}
            manage={manage}
            userId={userId}
          />
        ) : current.error ? (
          <Retry error={current.error} retry={() => current.refetch()} />
        ) : (
          <p role="status">Загружаем организацию…</p>
        )}
        {manage && <Create onCreate={setTarget} />}
      </fieldset>
    </Saving.Provider>
  );
}
function Retry({
  error,
  retry,
  reveal,
}: {
  error: unknown;
  retry: () => void;
  reveal?: boolean;
}) {
  return (
    <div
      ref={(node) => {
        if (reveal) node?.scrollIntoView({ block: "nearest" });
      }}
      className="grid gap-3 rounded-2xl bg-white p-4"
    >
      <p role="alert">{failure(error)}</p>
      <Button onClick={retry} variant="secondary">
        Повторить
      </Button>
    </div>
  );
}
function Details({
  target,
  manage,
  userId,
}: {
  target: Target;
  manage: boolean;
  userId: number;
}) {
  const client = useQueryClient();
  const url = subscriptionUrl(manage ? target.id : undefined);
  const queryKey = ["subscription", userId, url];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => readSubscription(url, signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  if (query.isFetching) return <p role="status">Загружаем подписку…</p>;
  if (query.error)
    return (
      <Retry
        reveal={manage}
        error={query.error}
        retry={() => query.refetch()}
      />
    );
  if (!query.data || query.data.tenant_id !== target.id)
    return <p role="alert">Не удалось проверить организацию.</p>;
  return (
    <>
      <Overview value={query.data} name={target.name} />
      {manage && (
        <>
          <div className="grid gap-1 justify-items-start">
            <Button variant="secondary" onClick={() => query.refetch()}>
              Обновить данные
            </Button>
            <p className="text-sm">
              Обновление и смена организации сбросят изменения в формах
              подписки, домена и роли.
            </p>
          </div>
          <Actions
            value={query.data}
            onSave={(saved) => client.setQueryData(queryKey, saved)}
          />
        </>
      )}
    </>
  );
}

export { Overview };
export type { Subscription };
