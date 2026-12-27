import { useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { parseId } from "./api";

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
  const [entry] = useState(() => {
    const saved =
      remember &&
      typeof window !== "undefined" &&
      location.pathname === Endpoint.ADMIN_ORGANIZATIONS
        ? window.history.state?.[historyKey]
        : undefined;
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
    gcTime: 30 * 60 * 1000,
  });
  function active() {
    return (
      !!root.current?.isConnected &&
      (!remember || location.pathname === Endpoint.ADMIN_ORGANIZATIONS)
    );
  }
  function rememberTarget(next?: Target) {
    if (!remember || !active()) return;
    window.history.replaceState(
      {
        ...window.history.state,
        [historyKey]: { key: entry.key, id: next?.id, name: next?.name },
      },
      "",
    );
  }
  function selectTarget(next?: Target) {
    if (!active()) return;
    rememberTarget(next);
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
    if (remember && window.history.state?.[historyKey]?.key !== entry.key)
      rememberTarget(target);
    cache.setQueryData<Drafts>(queryKey, (old = {}) => {
      const next: Drafts =
        operation === "create" || old.tenant === tenant
          ? { ...old }
          : { create: old.create, tenant };
      delete next.notice;
      next[operation] = {
        fields: Object.fromEntries(data) as Record<string, string>,
        revision,
      };
      return next;
    });
  }
  function begin(operation: Operation) {
    const snapshot = cache.getQueryData<Drafts>(queryKey);
    if (!active() || snapshot?.pending) return;
    const token = crypto.randomUUID();
    if (remember && window.history.state?.[historyKey]?.key !== entry.key)
      rememberTarget(target);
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
