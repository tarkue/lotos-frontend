import { api } from "@/src/shared/api";

export const events = {
  enrolled: "Зачисление на курс",
  rejected: "Отклонение заявки",
  material: "Новый материал",
  test: "Новый тест",
  result: "Результат теста",
  test_deadline: "Срок сдачи теста",
  homework: "Новое домашнее задание",
  homework_deadline: "Срок сдачи задания",
  review: "Проверка работы",
  grade: "Оценка",
  reply: "Ответ на комментарий",
  reaction: "Реакция на комментарий",
  session: "Новое занятие",
  rescheduled: "Перенос занятия",
  cancelled: "Отмена занятия",
  session_reminder: "Напоминание о занятии",
};
export type Kind = keyof typeof events;
export type Channels = { in_app: boolean; email: boolean };
export type Settings = Record<Kind, Channels>;
export type Notice = {
  id: number;
  kind: Kind;
  message: string;
  course_id: number;
  course_title: string;
  entity_id: number;
  created_at: string;
  read_at: string | null;
  due_at: string | null;
};
type Inbox = { items: Notice[]; unread: number; next_before_id: number | null };
const root = "/notifications";
export const noticeKeys = (userId: number) => ({
  count: ["notices", userId, "count"] as const,
  inbox: ["notices", userId, "inbox"] as const,
  settings: ["notices", userId, "settings"] as const,
});
export const notices = {
  count: (signal: AbortSignal) =>
    api.request<{ unread: number }>({ url: root + "/unread-count", signal }),
  list: (
    only_unread: boolean,
    before_id: number | undefined,
    signal: AbortSignal,
  ) =>
    api.request<Inbox>({
      url: root,
      params: { only_unread, before_id },
      signal,
    }),
  read: (id?: number) =>
    api.request<void>({
      url: root + (id === undefined ? "/read-all" : "/" + id + "/read"),
      method: "POST",
    }),
  settings: (signal: AbortSignal) =>
    api.request<Settings>({ url: root + "/settings", signal }),
  save: (kind: Kind, data: Channels) =>
    api.request<Channels>({
      url: root + "/settings/" + kind,
      method: "PUT",
      data,
    }),
};
