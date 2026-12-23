import { createContext, useContext, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { isAxiosError } from "axios";
import { Button } from "@/src/shared/ui/button";

export const levels = { easy: "Лёгкий", medium: "Средний", hard: "Сложный" };
export type Item = {
  id: number;
  text: string;
  type: "single" | "multiple";
  category: string;
  difficulty: keyof typeof levels;
  generated_by_nn: boolean;
  hint_text?: string | null;
  options: { content: string; is_correct: boolean }[];
};
export type Draft = {
  revision: number;
  content: {
    modules: {
      title: string;
      position: number;
      materials: {
        title: string;
        position: number;
        text_content?: string | null;
        transcript?: string | null;
      }[];
    }[];
  };
};
export const BankContext = createContext({
  course: 0,
  user: 0,
  deny: (status: number): void => {
    throw new Error(String(status));
  },
});
export function useBank() {
  const { course, user, deny } = useContext(BankContext);
  async function request<T>(
    path: string,
    method = "GET",
    data?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    try {
      return await api.request<T>({
        url: path.startsWith("/teacher/") ? path : `/courses/${course}/${path}`,
        method,
        data,
        signal,
        timeout: path.endsWith("/generate") ? 180000 : 30000,
      });
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || (status === 403 && !path.startsWith("/teacher/")))
        deny(status);
      throw error;
    }
  }
  return { course, user, request };
}
export function useBankFilter() {
  const { user, course } = useContext(BankContext);
  const client = useQueryClient();
  const queryKey = ["bank-selection", user, course, "filters"];
  const { data = { category: "", difficulty: "" } } = useQuery({
    queryKey,
    queryFn: skipToken,
    initialData: { category: "", difficulty: "" },
    gcTime: 30 * 60 * 1000,
  });
  return [
    data,
    (next: typeof data) => client.setQueryData(queryKey, next),
  ] as const;
}
export function useBankSelection(allowed: boolean) {
  const { user, course } = useContext(BankContext);
  const client = useQueryClient();
  const queryKey = ["bank-selection", user, course];
  // Only retain the working set in the session cache. Recheck access on every visit.
  const { data = [] } = useQuery<Item[]>({
    queryKey,
    queryFn: skipToken,
    initialData: [],
    gcTime: 30 * 60 * 1000,
  });
  const [verified, setVerified] = useState(false);
  if (allowed && !verified) setVerified(true);
  function setSelected(next: Item[] | ((items: Item[]) => Item[])) {
    client.setQueryData<Item[]>(queryKey, (items) =>
      typeof next === "function" ? next(items ?? []) : next,
    );
  }
  return { selected: verified ? data : [], setSelected };
}
export function useRead<T>(path: string, enabled = true) {
  const { course, user, request } = useBank();
  return useQuery({
    queryKey: ["bank", course, user, path],
    queryFn: ({ signal }) => request<T>(path, "GET", undefined, signal),
    retry: false,
    gcTime: 0,
    enabled,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
export function Pending({
  query,
}: {
  query: { error: unknown; refetch: () => unknown };
}) {
  return query.error ? (
    <div role="alert">
      {getApiErrorMessage(query.error)}
      <Button type="button" variant="secondary" onClick={() => query.refetch()}>
        Повторить
      </Button>
    </div>
  ) : (
    <p role="status">Загрузка…</p>
  );
}
export function Levels() {
  return Object.entries(levels).map(([id, label]) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));
}
