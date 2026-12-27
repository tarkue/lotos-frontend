import { useEffect, useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { parseId, type MemberRole } from "./api";

export type ConfirmedActions = {
  created?: { name: string; hostname: string };
  domain?: string;
  member?: { id: number; role: MemberRole };
};

const lifetime = 30 * 60 * 1000;
const actionsKey = (user: number, id?: number) => [
  "organization-actions",
  user,
  id,
];
export function useConfirmedActions(user: number, id?: number) {
  const cache = useQueryClient();
  const { data } = useQuery<ConfirmedActions>({
    queryKey: actionsKey(user, id),
    queryFn: skipToken,
    gcTime: lifetime,
  });
  function record(school: number, action: ConfirmedActions) {
    cache.setQueryData<ConfirmedActions>(
      actionsKey(user, school),
      (previous) => (action.created ? action : { ...previous, ...action }),
    );
  }
  return { actions: data, record };
}

export type Target = { id: number; name?: string };
export type Operation = "create" | "domain" | "member" | "subscription";
type Draft = { fields: Record<string, string>; revision?: number };
type Drafts = Partial<Record<Operation, Draft>> & {
  tenant?: number;
  pending?: { token: string; operation: Operation };
  completed?: string;
  notice?: { text: string; failed: boolean };
};

// История хранит выбор и ключ записи. Поля остаются только в памяти вкладки.
export function useOrganizationSession(userId: number, remember: boolean) {
  const root = useRef<HTMLFieldSetElement>(null);
  const cache = useQueryClient();
  const historyKey = "organization:" + userId;
  const lastKey = ["organization-selection", userId];
  const { data: last } = useQuery<{ key: string; id?: number; name?: string }>({
    queryKey: lastKey,
    queryFn: skipToken,
    gcTime: lifetime,
  });
  const [entry] = useState(() => {
    const fromHistory =
      typeof window !== "undefined" &&
      location.pathname === Endpoint.ADMIN_ORGANIZATIONS
        ? window.history.state?.[historyKey]
        : undefined;
    const saved = remember ? (fromHistory ?? last) : undefined;
    const id = parseId(String(saved?.id));
    return {
      key: saved?.key ?? crypto.randomUUID(),
      target: id
        ? { id, name: typeof saved.name === "string" ? saved.name : undefined }
        : undefined,
    };
  });
  const [target, setTarget] = useState<Target | undefined>(entry.target);
  const queryKey = ["organization-drafts", userId, entry.key];
  const { data: drafts = {} } = useQuery<Drafts>({
    queryKey,
    queryFn: skipToken,
    gcTime: lifetime,
  });
  function active() {
    return (
      !!root.current?.isConnected &&
      (!remember || location.pathname === Endpoint.ADMIN_ORGANIZATIONS)
    );
  }
  useEffect(() => {
    if (!remember || location.pathname !== Endpoint.ADMIN_ORGANIZATIONS) return;
    const choice = { key: entry.key, id: target?.id, name: target?.name };
    window.history.replaceState(
      { ...window.history.state, [historyKey]: choice },
      "",
    );
    cache.setQueryData(["organization-selection", userId], choice);
  }, [cache, entry.key, historyKey, remember, target, userId]);

  function selectTarget(next?: Target) {
    if (!active()) return;
    cache.setQueryData<Drafts>(queryKey, (old) =>
      old?.notice ? { ...old, notice: undefined } : old,
    );
    setTarget(next);
  }
  function edit(
    tenant: number | undefined,
    operation: Operation,
    data: FormData,
    revision?: number,
  ) {
    if (!active()) return;
    cache.setQueryData<Drafts>(queryKey, (old = {}) => {
      const next: Drafts =
        operation === "create" || old.tenant === tenant
          ? { ...old }
          : { create: old.create, tenant };
      delete next.notice;
      const fields = Object.fromEntries(data) as Record<string, string>;
      if (
        operation === "create" &&
        !fields.name.trim() &&
        !fields.hostname.trim()
      )
        delete next.create;
      else next[operation] = { fields, revision };
      return next;
    });
  }
  function begin(operation: Operation) {
    const snapshot = cache.getQueryData<Drafts>(queryKey);
    if (!active() || snapshot?.pending) return;
    const token = crypto.randomUUID();
    cache.setQueryData<Drafts>(queryKey, {
      ...snapshot,
      notice: undefined,
      pending: { token, operation },
    });
    return (message: string, failed: boolean) => {
      const detached = !active();
      cache.setQueryData<Drafts>(queryKey, (old) => {
        if (old?.pending?.token !== token) return old;
        const next = { ...old };
        delete next.pending;
        if (!failed && old[operation] === snapshot?.[operation])
          delete next[operation];
        if (detached) {
          next.completed = token;
          next.notice = {
            failed,
            text:
              operation === "subscription" && !failed
                ? "Запрос выполнен. Сверьте действующий тариф в сводке."
                : message,
          };
        }
        return next;
      });
    };
  }
  function discard(subscriptionOnly = false) {
    cache.setQueryData<Drafts>(queryKey, (old = {}) =>
      subscriptionOnly
        ? { ...old, subscription: undefined }
        : { create: old.create },
    );
  }
  return { root, active, target, selectTarget, drafts, edit, discard, begin };
}
