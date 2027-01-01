"use client";
import { flushSync } from "react-dom";
import { useId, useRef, useState } from "react";
import {
  useConfirmedActions,
  useOrganizationSession,
  type Target,
  type Operation,
} from "./session";
import { Plus, RefreshCw } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Link } from "@/src/shared/ui/link";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { UnsavedChangesDialog } from "@/src/shared/ui/modal";
import { Editing } from "./action";
import { Actions, Create, createTitle } from "./forms";
import { Overview, RecentActions } from "./overview";
import styles from "./organizations.module.css";
import {
  organizationApi,
  problem,
  parseId,
  invalidId,
  type Subscription,
} from "./api";

export function Organizations({ manage = false }: { manage?: boolean }) {
  const { role, user, isLoading, sessionError } = useAuth();
  if (isLoading) return <p role="status">Проверяем доступ…</p>;
  if (sessionError)
    return (
      <p role="alert">
        Не удалось проверить доступ. Повторите проверку сессии в шапке.
      </p>
    );
  if (!user || (manage && role !== RoleType.ADMIN))
    return (
      <div className="grid w-full gap-4">
        <p role="alert">Недостаточно прав для просмотра организаций.</p>
        {user && (
          <Link
            className="justify-self-start text-primary-hover underline"
            href={Endpoint.PROFILE}
          >
            Моя подписка в профиле
          </Link>
        )}
      </div>
    );
  return <OrganizationPanel key={user.id} userId={user.id} manage={manage} />;
}

export function OrganizationPanel({
  manage,
  userId,
  client = organizationApi,
}: {
  manage: boolean;
  userId: number;
  client?: typeof organizationApi;
}) {
  const cache = useQueryClient();
  const {
    root,
    active,
    target,
    selectTarget,
    drafts: sessionDrafts,
    begin,
    edit,
    discard,
  } = useOrganizationSession(userId, manage && client === organizationApi);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [input, setInput] = useState(target?.id.toString() ?? "");
  const [invalid, setInvalid] = useState(false);
  const [creating, setCreating] = useState(!!sessionDrafts.create);
  const [planVersion, setPlanVersion] = useState(0);
  const [updatingPlan, setUpdatingPlan] = useState(false);
  const busy = !!sessionDrafts.pending || updatingPlan;
  const openRef = useRef<() => void>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const search = useRef<HTMLFormElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const memberId = useId();
  const lookupId = useId();
  const announce = useRef(false);
  const errorId = useId();
  const createId = useId();
  const current = useQuery({
    queryKey: ["organization", userId],
    queryFn: client.current,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const selected = target ?? current.data;
  const id = selected?.id;
  const { actions, record } = useConfirmedActions(
    userId,
    manage ? id : undefined,
  );
  const queryKey = ["subscription", userId, manage ? "admin" : "profile", id];
  const subscription = useQuery({
    queryKey,
    enabled: id !== undefined,
    queryFn: ({ signal }) =>
      client.readSubscription(manage ? id : undefined, signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  const error = selected ? subscription.error : current.error;
  const loading = selected
    ? subscription.isFetching && !updatingPlan
    : current.isPending;
  const value = subscription.data;
  const issue = error ? problem(error) : undefined;
  const status = issue?.status;
  const drafts =
    sessionDrafts.tenant === id
      ? sessionDrafts
      : { create: sessionDrafts.create };
  const missing = status === 404 && !!target;
  const changed = input !== (target?.id.toString() ?? "");
  const blocked = changed || invalid;
  const invalidSearch = invalid || (missing && !changed);
  function focusSearch() {
    const field = search.current?.querySelector("input");
    field?.focus();
    field?.select();
  }
  function cancelInput() {
    setInput(target?.id.toString() ?? "");
    setInvalid(false);
    focusSearch();
  }
  function closeCreate() {
    setCreating(false);
    createButton.current?.focus();
  }
  function confirmDiscard(action: () => void, subscriptionOnly = false) {
    if (
      drafts.subscription ||
      (!subscriptionOnly && (drafts.domain || drafts.member))
    )
      setPending(() => () => {
        discard(subscriptionOnly);
        action();
      });
    else action();
  }
  function select(next?: Target) {
    const choice = next?.id === current.data?.id ? undefined : next;
    selectTarget(choice);
    setInput(choice?.id.toString() ?? "");
    setInvalid(false);
    announce.current = true;
  }
  function refresh() {
    announce.current = true;
    setRefreshVersion((version) => version + 1);
    if (selected) void subscription.refetch();
    else void current.refetch();
  }
  async function refreshPlan() {
    setUpdatingPlan(true);
    try {
      await subscription.refetch();
      setPlanVersion((version) => version + 1);
    } finally {
      announce.current = true;
      setUpdatingPlan(false);
    }
  }
  function reveal(node: HTMLElement | null) {
    if (!node || !announce.current || busy) return;
    announce.current = false;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: "nearest" });
  }
  function openRole() {
    flushSync(() => openRef.current?.());
    const field = document.getElementById(memberId);
    field?.focus();
    field?.closest("[data-disclosure]")?.scrollIntoView({ block: "nearest" });
  }
  const home = target && (
    <Button
      className={styles.button}
      type="button"
      variant="secondary"
      onClick={() => confirmDiscard(() => select())}
    >
      Моя организация
    </Button>
  );
  const controls = {
    client,
    record,
    begin,
    refresh: () => confirmDiscard(refreshPlan, true),
    busy,
    drafts,
    edit: (operation: Operation, data: FormData, revision?: number) =>
      edit(id, operation, data, revision),
  };
  return (
    <Editing.Provider value={controls}>
      <fieldset ref={root} disabled={busy} className="w-full min-w-0">
        <div
          className={styles.panel + " grid w-full min-w-0 grid-cols-1 gap-5"}
        >
          {manage && (
            <>
              <div className="grid min-w-0 grid-cols-1 items-center gap-4 sm-2:grid-cols-[1fr_auto]">
                <Typography.Title component="h1">Организации</Typography.Title>
                <form
                  aria-label="Выбор организации"
                  ref={search}
                  className={
                    styles.lookup +
                    " grid w-full max-w-96 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm-2:col-span-2"
                  }
                  onSubmit={(event) => {
                    event.preventDefault();
                    const entered = parseId(input);
                    if (!entered) {
                      setInvalid(true);
                      focusSearch();
                      return;
                    }
                    if (entered === id && !error) {
                      setInvalid(false);
                      setInput(target?.id.toString() ?? "");
                      return;
                    }
                    confirmDiscard(() =>
                      entered === id ? refresh() : select({ id: entered }),
                    );
                  }}
                >
                  <label
                    htmlFor={lookupId}
                    className="col-span-2 text-sm font-semibold"
                  >
                    ID организации
                  </label>
                  <Input
                    className={styles.field}
                    id={lookupId}
                    floatingLabel={false}
                    inputMode="numeric"
                    autoComplete="off"
                    name="id"
                    value={input}
                    aria-invalid={invalidSearch}
                    aria-describedby={invalidSearch ? errorId : undefined}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") cancelInput();
                    }}
                    onChange={(e) => {
                      setInput(e.target.value);
                      setInvalid(false);
                    }}
                  />
                  <Button
                    type="submit"
                    size="small"
                    className={styles.button + " min-h-11 px-3"}
                  >
                    Открыть
                  </Button>
                  {invalid && (
                    <p
                      id={errorId}
                      className="col-span-2 text-sm text-red"
                      role="alert"
                    >
                      {invalidId}
                    </p>
                  )}
                  {blocked && (
                    <div className="col-span-2 flex flex-wrap items-center gap-x-2">
                      <p className="text-sm text-dark-gray" role="status">
                        Для смены организации нажмите «Открыть».
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="small"
                        className={
                          styles.button + " min-h-11 text-primary-hover"
                        }
                        onClick={cancelInput}
                      >
                        Отменить ввод
                      </Button>
                    </div>
                  )}
                </form>
                <Button
                  type="button"
                  ref={createButton}
                  variant="secondary"
                  aria-controls={createId}
                  aria-expanded={creating}
                  className={
                    styles.button +
                    " justify-self-start sm-2:col-start-2 sm-2:row-start-1"
                  }
                  onClick={() => setCreating(!creating)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && creating) closeCreate();
                  }}
                >
                  <Plus aria-hidden size={18} />
                  {createTitle}
                </Button>
              </div>
              {sessionDrafts.notice && (
                <p
                  role={sessionDrafts.notice.failed ? "alert" : "status"}
                  className={
                    sessionDrafts.notice.failed ? "text-red" : "text-green"
                  }
                >
                  {sessionDrafts.notice.text}
                </p>
              )}
              {busy && (
                <p role="status">
                  {updatingPlan
                    ? "Обновляем подписку…"
                    : "Сохраняем изменения…"}
                </p>
              )}
              <div
                id={createId}
                hidden={!creating}
                className="min-w-0 rounded-2xl bg-white p-4 sm:p-6"
                onKeyDown={(event) => {
                  if (event.key === "Escape") closeCreate();
                }}
              >
                <Create
                  key={sessionDrafts.completed}
                  onCreate={(created) => {
                    if (active()) confirmDiscard(() => select(created));
                  }}
                />
              </div>
            </>
          )}
          {loading ? (
            <p role="status">
              {selected ? "Загружаем подписку…" : "Загружаем организацию…"}
            </p>
          ) : error || !value || value.tenant_id !== id ? (
            <div
              tabIndex={-1}
              ref={reveal}
              className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl bg-white p-4 sm:p-6 focus-visible:outline-primary-hover"
            >
              <p
                role="alert"
                className="text-red"
                id={missing && !blocked ? errorId : undefined}
              >
                {missing
                  ? "Организация ID " + id + " не найдена."
                  : issue
                    ? issue.message
                    : "Не удалось проверить организацию."}
              </p>
              <div className="flex flex-wrap gap-3">
                {missing ? (
                  <Button
                    className={styles.button}
                    type="button"
                    onClick={focusSearch}
                  >
                    Изменить ID
                  </Button>
                ) : (
                  (status !== 403 || !target) && (
                    <Button
                      className={styles.button}
                      type="button"
                      variant="secondary"
                      onClick={refresh}
                    >
                      Повторить
                    </Button>
                  )
                )}
                {home}
              </div>
            </div>
          ) : (
            <>
              <div
                tabIndex={-1}
                ref={reveal}
                role="region"
                aria-label={"Организация ID " + id}
                className="min-w-0 rounded-2xl focus-visible:outline-primary-hover"
              >
                <Overview
                  value={value}
                  name={selected?.name ?? actions?.created?.name}
                  refresh={
                    manage && (
                      <Button
                        type="button"
                        aria-label="Обновить данные"
                        title="Обновить данные"
                        variant="muted"
                        size="small"
                        className={
                          styles.button + " min-h-11 min-w-11 shrink-0"
                        }
                        disabled={blocked}
                        onClick={() => confirmDiscard(refresh)}
                      >
                        <RefreshCw aria-hidden size={18} />
                        <span className="hidden sm:inline">
                          Обновить данные
                        </span>
                      </Button>
                    )
                  }
                >
                  {manage && actions && <RecentActions actions={actions} />}
                  {manage && (
                    <div className="flex flex-wrap gap-2">
                      {home}
                      <Button
                        className={styles.button}
                        type="button"
                        variant="muted"
                        disabled={blocked}
                        onClick={openRole}
                      >
                        К роли участника
                      </Button>
                    </div>
                  )}
                </Overview>
              </div>
              {manage && (
                <fieldset
                  key={
                    id + "-" + refreshVersion + "-" + sessionDrafts.completed
                  }
                  disabled={blocked}
                  inert={blocked}
                  className="min-w-0 divide-y divide-base-border rounded-2xl bg-white px-4 sm:px-6 inert:text-dark-gray"
                >
                  <Actions
                    planVersion={planVersion}
                    openRef={openRef}
                    memberId={memberId}
                    value={value}
                    onSave={(saved) => {
                      if (!active()) {
                        void cache.invalidateQueries({ queryKey });
                        return;
                      }
                      cache.setQueryData<Subscription>(queryKey, (current) =>
                        current && current.revision > saved.revision
                          ? current
                          : saved,
                      );
                    }}
                  />
                </fieldset>
              )}
            </>
          )}
        </div>
      </fieldset>
      {pending && (
        <UnsavedChangesDialog
          canSave={false}
          onCancel={() => {
            setPending(null);
            setInput(target?.id.toString() ?? "");
            setInvalid(false);
          }}
          onDiscard={() => {
            setPending(null);
            pending();
          }}
        />
      )}
    </Editing.Provider>
  );
}
export { Overview };
export type { Subscription };
