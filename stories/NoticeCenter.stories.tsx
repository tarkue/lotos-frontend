import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  events,
  type Notice,
  type Settings,
  type notices,
} from "@/src/entity/notice";
import { NoticeCenter, NoticeContext } from "@/src/pages/notifications";
import { deadline } from "./notice-fixture";
import { userEvent, within } from "storybook/test";

type Scenario = "inbox" | "channels" | "empty" | "retry";
function demo(scenario: Scenario) {
  const client = new QueryClient();
  let fail = scenario === "retry";
  const settings = Object.fromEntries(
    Object.keys(events).map((kind) => [kind, { in_app: true, email: false }]),
  ) as Settings;
  const items: Notice[] =
    scenario === "empty"
      ? []
      : [
          { ...deadline },
          {
            id: 1,
            kind: "material",
            course_id: 2,
            entity_id: 4,
            course_title: "История искусств",
            message: "Опубликован новый материал",
            created_at: "2026-12-21T09:00:00Z",
            due_at: null,
            read_at: "2026-12-21T15:00:00Z",
          },
        ];
  const unread = () => items.filter((item) => !item.read_at);
  const service: typeof notices = {
    count: async () => ({ unread: unread().length }),
    list: async (only) => ({
      items: (only ? unread() : items).map((item) => ({ ...item })),
      unread: unread().length,
      next_before_id: null,
    }),
    read: async (id) => {
      for (const item of unread())
        if (id === undefined || id === item.id)
          item.read_at = new Date().toISOString();
    },
    settings: async () => ({ ...settings }),
    save: async (kind, channels) => {
      if (fail) {
        fail = false;
        throw new Error("Ошибка сохранения");
      }
      settings[kind] = channels;
      return channels;
    },
  };
  return { client, service };
}
function Center({ scenario }: { scenario: Scenario }) {
  const { client, service } = useMemo(() => demo(scenario), [scenario]);
  return (
    <QueryClientProvider client={client}>
      <NoticeContext.Provider value={service}>
        <NoticeCenter
          key={scenario}
          userId={1}
          initialSettings={scenario === "channels" || scenario === "retry"}
        />
      </NoticeContext.Provider>
    </QueryClientProvider>
  );
}
export default {
  id: "notice-center",
  title: "Уведомления/Центр",
  component: Center,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Center>;
type Story = StoryObj<typeof Center>;
export const Channels: Story = {
  name: "Каналы",
  args: { scenario: "channels" },
};
export const Inbox: Story = { name: "Входящие", args: { scenario: "inbox" } };
export const Empty: Story = {
  name: "Пустой список",
  args: { scenario: "empty" },
};
export const Retry: Story = {
  name: "Ошибка при первом изменении канала",
  args: { scenario: "retry" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const event = await canvas.findByRole("group", {
      name: "Зачисление на курс",
    });
    await userEvent.click(within(event).getByText("Почта"));
    await canvas.findByRole("alert");
  },
};
