import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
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
export const field =
  "block scroll-mt-12 w-full min-w-0 min-h-11 rounded-lg border border-base-border bg-white px-3 py-2 text-base/6 text-black placeholder:text-dark-gray focus-visible:outline-2 focus-visible:outline-primary";
export const card =
  "min-w-0 space-y-3 rounded-2xl border border-base-border bg-white p-4 [overflow-wrap:anywhere] sm:p-5";
export function Levels() {
  return Object.entries(levels).map(([id, label]) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));
}
