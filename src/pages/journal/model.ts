import { api } from "@/src/shared/api";
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { isAxiosError } from "axios";

export type Lesson = {
  id: number;
  topic: string;
  starts_at: string;
  timezone: string;
};
export type Student = {
  student_id: number;
  student_name: string;
  is_enrolled: boolean;
};
export const marks = {
  present: "Присутствует",
  late: "Опоздал",
  absent: "Отсутствует",
};
export type Attendance = Student & { status: keyof typeof marks | null };
export type Grade = {
  id: number;
  student_id: number;
  session_id: number | null;
  value: number;
  comment: string | null;
};
export type Change = {
  id: number;
  record_id: number;
  actor_id: number | null;
  changed_at: string;
  entity_type: "grade" | "session" | "attendance";
  action: "create" | "update" | "delete";
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};
export type List<T> = {
  items: T[];
  page: number;
  total_pages: number;
  total: number;
};
export const sections = {
  sessions: "Занятия",
  grades: "Оценки",
  history: "История",
};
export const exportsCsv = {
  sessions: "Занятия",
  attendance: "Посещаемость",
  grades: "Оценки",
};
export const JournalContext = createContext<{
  course: number;
  user: number;
  deny: (status: number) => void;
}>({
  course: 0,
  user: 0,
  deny: () => {},
});
export function useJournal() {
  const { course, user, deny } = useContext(JournalContext);
  const key = ["journal", course, user];
  async function request<T>(
    path: string,
    method = "GET",
    data?: unknown,
    signal?: AbortSignal,
  ) {
    try {
      return await api.request<T>({
        url: `/courses/${course}/journal/${path}`,
        method,
        data,
        signal,
        responseType: path.startsWith("export?") ? "blob" : "json",
      });
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 403) deny(status);
      throw error;
    }
  }
  return { key, request, course };
}
export function useList<T>(path: string, page: number, date = "") {
  const { key, request } = useJournal();
  return useQuery({
    queryKey: [...key, path, page, date],
    queryFn: ({ signal }) =>
      request<List<T>>(
        `${path}?page=${page}&page_size=20${dayRange(date)}`,
        "GET",
        undefined,
        signal,
      ),
    retry: false,
    gcTime: 0,
  });
}
export function useOptions<T>(path: "students" | "sessions") {
  const { key, request } = useJournal();
  return useQuery({
    queryKey: [...key, path, "options"],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const rows: T[] = [];
      for (let page = 1; ; page++) {
        const result = await request<List<T>>(
          `${path}?page=${page}&page_size=100`,
          "GET",
          undefined,
          signal,
        );
        rows.push(...result.items);
        if (page >= result.total_pages) return rows;
      }
    },
  });
}
export function when(value: string, timeZone?: string) {
  try {
    return new Date(value).toLocaleString("ru-RU", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    });
  } catch {
    return (
      new Date(value).toISOString().replace("T", " ").slice(0, 16) + " UTC"
    );
  }
}
export const field =
  "block w-full min-w-0 max-w-full rounded-lg border border-base-border bg-base px-3 py-2 min-h-11 focus:outline-2 focus:outline-primary-hover disabled:text-dark-gray";
export const panel =
  "rounded-2xl bg-base p-4 sm:p-5 space-y-3 [overflow-wrap:anywhere]";

function dayRange(date: string) {
  if (!date) return "";
  const start = new Date(date + "T00:00:00");
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return (
    "&" +
    new URLSearchParams({
      starts_from: start.toISOString(),
      starts_before: end.toISOString(),
    })
  );
}
export function lessonTime(lesson: Lesson) {
  return (
    when(lesson.starts_at) +
    " · " +
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
}

export function studentLabel(student: Student) {
  return student.student_name + " · №" + student.student_id;
}

export const dialogStyle =
  "m-auto w-[calc(100%-2rem)] rounded-2xl p-5 text-black backdrop:bg-black/35";
