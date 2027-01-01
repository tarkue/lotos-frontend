import { api } from "@/src/shared/api";
import type { Kind } from "./events";
export { events, type Kind } from "./events";

const linkEvents = new EventTarget();

export function notifyNoticeLink(userId: number) {
  linkEvents.dispatchEvent(new Event(String(userId)));
}

export function onNoticeLink(userId: number, listener: () => void) {
  const key = String(userId);
  linkEvents.addEventListener(key, listener);
  return () => linkEvents.removeEventListener(key, listener);
}

export type Channels = { in_app: boolean; email: boolean };
export type Settings = Record<Kind, Channels>;
export type Notice = {
  id: number;
  kind: Kind;
  message: string;
  course_id: number | null;
  course_title: string | null;
  link?: string | null;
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
